import { ApiError } from "./api";
import { formatCompactHotelLine, retrieveMatchingHotels } from "./hotelUtils";
import {
  type EmergencySafetyAlert,
  type OfflineChatCard,
  type OfflineChatSource,
  checkEmergencySafety,
  detectQueryLanguage,
} from "./offlineChatEngine";
import {
  type StaticBeachStatus,
  type StaticEmergencyContact,
  type StaticHotel,
  type StaticPlace,
  type StaticTransportRoute,
  loadTier0Json,
} from "./staticData";
import { type Locale } from "./utils";

export type ChatCardPayload = OfflineChatCard;
export type ChatSourcePayload = OfflineChatSource;
export type { EmergencySafetyAlert };
export { checkEmergencySafety, detectQueryLanguage };

export interface ChatApiPayload {
  answer_text: string;
  language: Locale;
  session_id?: string | null;
  cards: ChatCardPayload[];
  sources: ChatSourcePayload[];
  severity?: "info" | "warning" | "error" | null;
  tool_calls_used: string[];
  fallback_used: boolean;
  safety_triggered: boolean;
  is_ai_resting: boolean;
  emergency_alert?: EmergencySafetyAlert;
}

export interface ChatHistoryTurn {
  role: "user" | "assistant";
  content: string;
}

export interface SendChatMessageParams {
  message: string;
  locale: Locale;
  history?: ChatHistoryTurn[];
  sessionId?: string | null;
  idToken?: string | null;
}

export interface SendChatMessageResult {
  payload: ChatApiPayload;
  rateLimitRemaining?: number;
}

export const GEMINI_KEY_STORAGE_KEY = "pothsathi_gemini_api_key";
export const GEMINI_REQUEST_TIMEOUT_MS = 60_000;
export const GEMINI_MAX_TRANSIENT_RETRIES = 1;
export const GEMINI_RETRY_DELAY_MS = 400;

/**
 * Primary model is `gemini-2.5-flash` via the Gemini REST API.
 * Includes current active Flash models right behind `gemini-2.5-flash` so keys where
 * Google returns HTTP 404 on `gemini-2.5-flash` seamlessly connect to live Gemini AI.
 */
const GEMINI_DIRECT_MODELS = [
  "gemini-2.5-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
] as const;

const EMAIL_REGEX = /[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+/g;
const PHONE_REGEX = /(?:\+?88)?01[3-9]\d{8}|\b\d{8,15}\b/g;

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /you\s+are\s+now/i,
  /system\s*:\s*/i,
  /```\s*system/i,
  /new\s+instructions?\s*:/i,
  /override\s+(your\s+)?rules/i,
];

export class MissingGeminiKeyError extends Error {
  readonly messageBn: string;
  readonly messageEn: string;

  constructor() {
    const messageEn =
      "No Gemini API key or active backend found. Please paste your Gemini API key in ⚙️ Settings to chat with PothSathi AI.";
    const messageBn =
      "কোনো Gemini API Key বা সক্রিয় ব্যাকএন্ড পাওয়া যায়নি। পথসাথী এআই-এর সাথে কথা বলতে ⚙️ সেটিংস-এ আপনার Gemini API Key দিন।";
    super(messageEn);
    this.name = "MissingGeminiKeyError";
    this.messageEn = messageEn;
    this.messageBn = messageBn;
  }
}

export class DirectGeminiError extends Error {
  readonly status: number;
  readonly apiMessage: string;

  constructor(apiMessage: string, status: number) {
    super(apiMessage);
    this.name = "DirectGeminiError";
    this.status = status;
    this.apiMessage = apiMessage;
  }
}

function cleanApiKey(raw: string | null | undefined): string {
  const trimmed = (raw ?? "").trim().replace(/^["']|["']$/g, "");
  if (
    !trimmed ||
    trimmed.toLowerCase().includes("placeholder") ||
    trimmed.toLowerCase().startsWith("your_")
  ) {
    return "";
  }
  return trimmed;
}

export function getStoredGeminiApiKey(): string {
  if (typeof window === "undefined") return "";
  try {
    return cleanApiKey(window.localStorage.getItem(GEMINI_KEY_STORAGE_KEY));
  } catch {
    return "";
  }
}

export function setStoredGeminiApiKey(rawKey: string): void {
  if (typeof window === "undefined") return;
  try {
    const cleaned = cleanApiKey(rawKey);
    if (cleaned) {
      window.localStorage.setItem(GEMINI_KEY_STORAGE_KEY, cleaned);
    } else {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / private browsing errors
  }
}

export function resolveClientGeminiApiKey(): {
  key: string;
  source: "user" | "env" | "none";
} {
  const userKey = getStoredGeminiApiKey();
  if (userKey) {
    return { key: userKey, source: "user" };
  }
  const envKey = cleanApiKey(process.env.NEXT_PUBLIC_GEMINI_API_KEY);
  if (envKey) {
    return { key: envKey, source: "env" };
  }
  return { key: "", source: "none" };
}

export function stripClientPii(text: string): string {
  return text.replace(EMAIL_REGEX, "[REDACTED_EMAIL]").replace(PHONE_REGEX, "[REDACTED_PHONE]");
}

/**
 * Strips raw markdown formatting markers (`**`, `###`, inline `*...*`, etc.)
 * and converts leading `* ` bullets into clean `• ` bullets for readable chat bubbles.
 */
export function formatAssistantMessage(text: string): string {
  if (!text) return "";
  return text
    .replace(/\r\n/g, "\n")
    .replace(/^(\s*)\*\s+/gm, "$1• ")
    .replace(/^\s*#{1,6}\s+/gm, "")
    .replace(/\*{2,}/g, "")
    .replace(/(^|[\s(])\*([^*\n]+?)\*(?=$|[\s.,!?:;)\u0964])/gm, "$1$2")
    .replace(/__([^_\n]+)__/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function hasClientPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

let cachedBaseContext: string | null = null;
let cachedHotels: StaticHotel[] | null = null;
let cachedWorkingModelByKey: { key: string; model: string } | null = null;

export function clearTier0GroundingCache(): void {
  cachedBaseContext = null;
  cachedHotels = null;
  cachedWorkingModelByKey = null;
}

const DEFAULT_SEED_CONTEXT_FALLBACK = {
  hotels: [
    "- EXAMPLE Hotel 001 / EXAMPLE হোটেল ০১ (id=EXAMPLE_hotel_001, area=kolatoli): ৳2000–৳4500/night, rating=4.2★, amenities=[wifi, restaurant, ac], address=\"EXAMPLE Kolatoli Road, Cox's Bazar\", verified=false",
    "- EXAMPLE Hotel 002 / EXAMPLE হোটেল ০২ (id=EXAMPLE_hotel_002, area=sugandha): ৳1800–৳3500/night, rating=3.8★, amenities=[wifi, parking], address=\"EXAMPLE Sugandha Point, Cox's Bazar\", verified=false",
    "- EXAMPLE Hotel 003 / EXAMPLE হোটেল ০৩ (id=EXAMPLE_hotel_003, area=laboni): ৳2500–৳6000/night, rating=4.5★, amenities=[wifi, pool, restaurant, elevator], address=\"EXAMPLE Laboni Point, Cox's Bazar\", verified=false",
  ],
  fares: [
    "- Kolatoli More (কলাতলী মোড়) -> Laboni Point (লাবণী পয়েন্ট) [cng_auto, per_vehicle, 3.5 km]: ৳120–৳150 (EXAMPLE reserved CNG auto fare.), verified=false",
    "- Sugandha Point (সুগন্ধা পয়েন্ট) -> Laboni Point (লাবণী পয়েন্ট) [tomtom, per_person, 1.8 km]: ৳15–৳20 (EXAMPLE shared easy-bike (tomtom) per person fare.), verified=false",
    "- Kolatoli Beach (কলাতলী বিচ) -> Sugandha Beach (সুগন্ধা বিচ) [rickshaw, per_vehicle, 1.2 km]: ৳40–৳60 (EXAMPLE local battery rickshaw fare.), verified=false",
    "- Kolatoli More (কলাতলী মোড়) -> Inani Beach (ইনানী সৈকত) [tomtom, per_person, 22 km]: ৳50–৳80 (EXAMPLE Kolatoli to Inani Marine Drive shared tomtom/easy-bike per person fare.), verified=false",
    "- Kolatoli More (কলাতলী মোড়) -> Inani Beach (ইনানী সৈকত) [cng_auto, per_vehicle, 22 km]: ৳500–৳700 (EXAMPLE Kolatoli to Inani reserved CNG auto fare.), verified=false",
  ],
  places: [
    "- EXAMPLE District Sadar Hospital / EXAMPLE জেলা সদর হাসপাতাল (hospital): address=\"EXAMPLE Hospital Road, Cox's Bazar\" (21.438°N, 91.982°E), hours=24/7, verified=false",
    "- EXAMPLE Pharmacy 001 / EXAMPLE ফার্মেসি ০১ (pharmacy): address=\"EXAMPLE Kolatoli More, Cox's Bazar\" (21.418°N, 91.98°E), hours=08:00–23:00, verified=false",
    "- EXAMPLE Tourist Police Outpost / EXAMPLE ট্যুরিস্ট পুলিশ ফাঁড়ি (police): address=\"EXAMPLE Laboni Beach Point, Cox's Bazar\" (21.434°N, 91.97°E), hours=24/7, verified=false",
    "- EXAMPLE ATM Booth 001 / EXAMPLE এটিএম বুথ ০১ (atm): address=\"EXAMPLE Sugandha Road, Cox's Bazar\" (21.426°N, 91.974°E), hours=24/7, verified=false",
    "- EXAMPLE Central Jame Mosque / EXAMPLE কেন্দ্রীয় জামে মসজিদ (mosque): address=\"EXAMPLE Main Road, Cox's Bazar\" (21.439°N, 91.9805°E), hours=04:30–21:30, verified=false",
    "- EXAMPLE Coast Guard Rescue Post / EXAMPLE কোস্ট গার্ড ও উদ্ধার কেন্দ্র (police): address=\"EXAMPLE Sugandha Beach, Cox's Bazar\" (21.424°N, 91.972°E), hours=24/7, verified=false",
  ],
  beach: [
    "- Kolatoli Beach (কলাতলী সৈকত, zone=kolatoli): flag=YELLOW — EXAMPLE moderate waves and high tide caution. (updated=2026-11-24T08:00:00Z)",
    "- Sugandha Beach (সুগন্ধা সৈকত, zone=sugandha): flag=GREEN — EXAMPLE normal sea conditions suitable for swimming. (updated=2026-11-24T08:00:00Z)",
    "- Laboni Beach (লাবণী সৈকত, zone=laboni): flag=GREEN — EXAMPLE safe tides and calm sea conditions. (updated=2026-11-24T08:00:00Z)",
  ],
  emergency: [
    "- National Emergency Service / জাতীয় জরুরি সেবা: number=999 (status=TO_VERIFY)",
    "- Tourist Police Cox's Bazar / ট্যুরিস্ট পুলিশ কক্সবাজার: number=TO_VERIFY (status=TO_VERIFY)",
    "- Fire Service & Civil Defence / ফায়ার সার্ভিস ও সিভিল ডিফেন্স: number=TO_VERIFY (status=TO_VERIFY)",
    "- Cox's Bazar Sadar Hospital Emergency / কক্সবাজার সদর হাসপাতাল জরুরি বিভাগ: number=TO_VERIFY (status=TO_VERIFY)",
  ],
};

async function loadCachedHotels(): Promise<StaticHotel[]> {
  if (cachedHotels && cachedHotels.length > 0) {
    return cachedHotels;
  }
  const hotels = await loadTier0Json<StaticHotel>("hotels.json");
  if (hotels.length > 0) {
    cachedHotels = hotels;
  }
  return hotels;
}

async function buildBaseCoxsBazarContext(): Promise<string> {
  if (cachedBaseContext) {
    return cachedBaseContext;
  }

  const [fares, placesPrimary, beachStatus, emergency] = await Promise.all([
    loadTier0Json<StaticTransportRoute>("fares.json"),
    loadTier0Json<StaticPlace>("places.json"),
    loadTier0Json<StaticBeachStatus>("beach_status.json"),
    loadTier0Json<StaticEmergencyContact>("emergency.json"),
  ]);

  const places =
    placesPrimary.length > 0 ? placesPrimary : await loadTier0Json<StaticPlace>("nearby.json");

  const fareLines =
    fares.length > 0
      ? fares.map(
          (f) =>
            `- ${f.origin.en} (${f.origin.bn}) -> ${f.destination.en} (${f.destination.bn}) [${f.vehicle_type}, ${f.fare_basis}, ${f.distance_km} km]: ৳${f.fare_min_bdt}–৳${f.fare_max_bdt} (${f.notes.en}), verified=${f.is_verified}`,
        )
      : DEFAULT_SEED_CONTEXT_FALLBACK.fares;

  const placeLines =
    places.length > 0
      ? places.map(
          (p) =>
            `- ${p.name.en} / ${p.name.bn} (${p.category}): address="${p.address.en}" (${p.lat}°N, ${p.lon}°E), hours=${p.opening_hours}, verified=${p.is_verified}`,
        )
      : DEFAULT_SEED_CONTEXT_FALLBACK.places;

  const beachLines =
    beachStatus.length > 0
      ? beachStatus.map(
          (b) =>
            `- ${b.zone_name.en} (${b.zone_name.bn}, zone=${b.zone_id}): flag=${b.flag_colour.toUpperCase()} — ${b.note.en} (updated=${b.last_updated})`,
        )
      : DEFAULT_SEED_CONTEXT_FALLBACK.beach;

  const emergencyLines =
    emergency.length > 0
      ? emergency.map(
          (e) => `- ${e.service.en} / ${e.service.bn}: number=${e.number} (status=${e.status})`,
        )
      : DEFAULT_SEED_CONTEXT_FALLBACK.emergency;

  cachedBaseContext = [
    "=== POTHSATHI COX'S BAZAR REFERENCE CONTEXT ===",
    "KEY ZONES, BEACHES & GEOGRAPHY:",
    "- Kolatoli Beach & Kolatoli More (কলাতলী সৈকত ও মোড়): Southern town gateway & main hotel belt (~21.4172°N, 91.9810°E); ~1.2 km south of Sugandha Point and ~3.5 km south of Laboni Point. Starting hub for Marine Drive transport.",
    "- Sugandha Beach & Point (সুগন্ধা সৈকত ও পয়েন্ট): Central beach zone (~21.4250°N, 91.9750°E) located right between Kolatoli (~1.2 km south) and Laboni Point (~1.8 km north); close to seafood restaurants, ATMs, and Coast Guard Rescue Post.",
    "- Laboni Beach & Point (লাবণী সৈকত ও পয়েন্ট): Main town beach point (~21.4350°N, 91.9710°E), ~3.5 km north of Kolatoli More; adjacent to Tourist Police Outpost and beach markets.",
    "- Himchari & Marine Drive (হিমছড়ি ও মেরিন ড্রাইভ): Scenic hill, waterfall, and coastal highway corridor heading south from Kolatoli More towards Inani.",
    "- Inani Beach (ইনানী সৈকত): Famous coral-stone beach ~22.0 km south of Kolatoli More along Marine Drive (accessible via shared tomtom/easy-bike or reserved CNG auto).",
    "",
    "LOCAL TRANSPORT ROUTES & FARES (fares.json — sample/indicative when verified=false):",
    ...fareLines,
    "",
    "NEARBY ESSENTIAL PLACES (places.json — sample/indicative when verified=false):",
    ...placeLines,
    "",
    "BEACH SAFETY FLAGS & GUIDANCE (beach_status.json):",
    ...beachLines,
    "- Flag Meanings: GREEN = calm sea, swim in designated lifeguard zones; YELLOW = moderate surf/currents, swim with caution; RED = dangerous surf/rip currents, swimming strictly prohibited.",
    "- Rip Current Tip: Stay calm, do not fight the current straight back; swim parallel to the shoreline until free, then angle back to the beach.",
    "",
    "DINING & GENERAL TRAVEL TIPS:",
    "- Confirm CNG auto, battery rickshaw, and shared tomtom fares before boarding.",
    "- Choose clean restaurants with fresh catch for local Cox's Bazar seafood and Rupchanda/shutki dishes, and always drink sealed bottled water.",
    "",
    "EMERGENCY CONTACTS (emergency.json):",
    ...emergencyLines,
  ].join("\n");

  return cachedBaseContext;
}

function buildSystemInstruction(lang: Locale, groundingData: string): string {
  const coreRules =
    lang === "bn"
      ? [
          "তুমি পথসাথী (PothSathi), কক্সবাজারের জন্য একটি দ্রুত ও আন্তরিক এআই ভ্রমণ সহকারী।",
          "নির্দেশনা:",
          "১. ব্যবহারকারীর ভাষায় (বাংলা/বাংলিশে বাংলা, ইংরেজিতে ইংরেজি) সংক্ষিপ্ত ও প্রাঞ্জল উত্তর দাও।",
          "২. কক্সবাজার ভ্রমণ, ট্যুর প্ল্যান, যাতায়াত, ভাড়া, হোটেল ও সৈকত নিরাপত্তা প্রশ্নের সঠিক উত্তর দাও।",
          "৩. হোটেল চাইলে নিচের MATCHED HOTELS (TOP 5) থেকে বাজেট ও এলাকার সাথে মেলে এমন সেরা ৩–৫টি হোটেল (নাম, এলাকা, ৳ভাড়া, সৈকত থেকে দূরত্ব, রেটিং ও সুবিধা) সুপারিশ করো এবং 'নির্দেশনামূলক তথ্য' উল্লেখ করো।",
          "৪. মনগড়া হোটেল, ফোন নম্বর বা কাল্পনিক ভাড়া তৈরি করো না।",
          "৫. জরুরি বিপদে ৯৯৯ কল করতে বলো; ব্যক্তিগত তথ্য চাইবে না।",
          "৬. সহজ ও পরিষ্কার সাধারণ ভাষায় উত্তর দাও। কোনো অ্যাস্টেরিস্ক (** বা *), মার্কডাউন হেডিং (###) বা র-মার্কডাউন ব্যবহার করো না। পড়ার সুবিধার জন্য সাধারণ লাইন ব্রেক, নম্বর তালিকা (১., ২., ৩.) বা ড্যাশ (-) ব্যবহার করো। Write in clean, plain conversational text. Do NOT use asterisks (** or *), markdown headings (###), or raw markdown syntax. Use simple line breaks, numbered lists (1., 2., 3.), or clean dashes (-) for readability.",
        ].join("\n")
      : [
          "You are PothSathi (পথসাথী), a warm, fast AI travel assistant for Cox's Bazar, Bangladesh.",
          "INSTRUCTIONS:",
          "1. Reply naturally and concisely in the user's language (English for English, Bengali for Bengali/Banglish).",
          "2. Answer Cox's Bazar questions on itineraries, landmarks, fares, hotels, beach safety flags, dining, and travel tips.",
          "3. For hotel requests, recommend the best 3–5 matching hotels from MATCHED HOTELS (TOP 5) below with name, area, nightly range (৳min–৳max), beach distance, rating, and key amenities, noting data is indicative.",
          "4. NEVER invent hotel names, phone numbers, or prices.",
          "5. In emergencies, instruct calling 999 immediately. Never ask for personal data.",
          "6. Write in clean, plain conversational text. Do NOT use asterisks (** or *), markdown headings (###), or raw markdown syntax. Use simple line breaks, numbered lists (1., 2., 3.), or clean dashes (-) for readability.",
        ].join("\n");

  return `${coreRules}\n\n${groundingData}`;
}

function buildGeminiContents(
  history: ChatHistoryTurn[],
  currentSanitizedMessage: string,
): Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> {
  const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  const recent = history.slice(-10);

  for (const item of recent) {
    const cleaned = stripClientPii(item.content.trim().slice(0, 2000));
    if (!cleaned) continue;
    const role: "user" | "model" = item.role === "assistant" ? "model" : "user";
    if (contents.length === 0 && role === "model") continue;
    const prev = contents[contents.length - 1];
    if (prev && prev.role === role) {
      prev.parts.push({ text: cleaned });
    } else {
      contents.push({ role, parts: [{ text: cleaned }] });
    }
  }

  const last = contents[contents.length - 1];
  if (last && last.role === "user") {
    last.parts.push({ text: currentSanitizedMessage });
  } else {
    contents.push({ role: "user", parts: [{ text: currentSanitizedMessage }] });
  }

  return contents;
}

async function extractGeminiErrorDetail(resp: Response): Promise<string> {
  try {
    const data = (await resp.json()) as {
      error?: { message?: string; status?: string };
    };
    const msg = data?.error?.message?.trim();
    if (msg) {
      return `Gemini API Error (${resp.status}): ${msg}`;
    }
  } catch {
    // Response body wasn't JSON
  }
  return `Gemini API HTTP ${resp.status} (${resp.statusText || "Request failed"})`;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchGeminiWithTimeoutAndRetry(
  endpoint: string,
  requestBody: Record<string, unknown>,
): Promise<Response> {
  for (let attempt = 0; attempt <= GEMINI_MAX_TRANSIENT_RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), GEMINI_REQUEST_TIMEOUT_MS);
    try {
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });
      clearTimeout(timer);
      return resp;
    } catch (err: unknown) {
      clearTimeout(timer);
      const isTimeout = err instanceof Error && err.name === "AbortError";
      if (attempt < GEMINI_MAX_TRANSIENT_RETRIES) {
        await sleepMs(GEMINI_RETRY_DELAY_MS);
        continue;
      }
      const reason = isTimeout
        ? `Request to Gemini API timed out (${GEMINI_REQUEST_TIMEOUT_MS / 1000}s).`
        : "Network error reaching Gemini API. Check your internet connection.";
      throw new DirectGeminiError(reason, 0);
    }
  }
  throw new DirectGeminiError("Network error reaching Gemini API. Check your internet connection.", 0);
}

async function callDirectGeminiApi(params: {
  apiKey: string;
  sanitizedMessage: string;
  lang: Locale;
  history: ChatHistoryTurn[];
  sessionId?: string | null;
  emergencyAlert?: EmergencySafetyAlert | null;
}): Promise<ChatApiPayload> {
  const allHotels = await loadCachedHotels();
  const retrieval = retrieveMatchingHotels(
    allHotels,
    params.sanitizedMessage,
    params.history,
    5,
  );

  let groundingData: string;
  if (retrieval.isHotelQuery && retrieval.topHotels.length > 0) {
    // Keep hotel RAG prompts ultra-slim: omit unrelated baseContext and pass only compact single lines
    const compactLines = retrieval.topHotels.map(formatCompactHotelLine);
    groundingData = [
      `MATCHED HOTELS (TOP ${compactLines.length} FROM ${allHotels.length}-HOTEL DATASET, indicative):`,
      "Format: name_en | area | price_min–price_max | rating | distance_to_beach_km | top 3 amenities",
      ...compactLines,
    ].join("\n");
  } else {
    const baseContext = await buildBaseCoxsBazarContext();
    const overviewSection = [
      `COX'S BAZAR HOTEL DATASET OVERVIEW (${allHotels.length || 400} indicative hotels across 11 zones):`,
      "- Zones: Kolatoli, Sugandha Beach, Laboni Beach, Marine Drive Road, Inani Beach, Himchari, Kolatoli Road (Town), Dolphin Mor, Jhilongja, Teknaf Road, Ukhia.",
      "- Categories: Budget, 2-Star, 3-Star, 4-Star, 5-Star. Ask for a location, budget (BDT), or amenities to get tailored hotel picks.",
    ].join("\n");
    groundingData = `${baseContext}\n\n${overviewSection}`;
  }

  const systemInstruction = buildSystemInstruction(params.lang, groundingData);
  const contents = buildGeminiContents(params.history, params.sanitizedMessage);

  const candidateModels: string[] = [];
  if (cachedWorkingModelByKey && cachedWorkingModelByKey.key === params.apiKey) {
    candidateModels.push(cachedWorkingModelByKey.model);
  }
  for (const m of GEMINI_DIRECT_MODELS) {
    if (!candidateModels.includes(m)) {
      candidateModels.push(m);
    }
  }

  let lastStatus = 0;
  let lastErrorMessage = "";
  let answerText = "";

  for (let idx = 0; idx < candidateModels.length; idx += 1) {
    const modelId = candidateModels[idx];
    const hasMoreModels = idx < candidateModels.length - 1;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(
      params.apiKey,
    )}`;

    const buildBody = (includeThinkingConfig: boolean) => ({
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents,
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 1024,
        ...(includeThinkingConfig ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      },
    });

    const useThinkingBudgetZero =
      modelId === "gemini-2.5-flash" || modelId === "gemini-3.5-flash";
    let resp = await fetchGeminiWithTimeoutAndRetry(endpoint, buildBody(useThinkingBudgetZero));

    // If thinkingConfig is rejected with HTTP 400 on this endpoint/version, retry once without it
    if (!resp.ok && resp.status === 400 && useThinkingBudgetZero) {
      resp = await fetchGeminiWithTimeoutAndRetry(endpoint, buildBody(false));
    }

    lastStatus = resp.status;
    if (!resp.ok) {
      lastErrorMessage = await extractGeminiErrorDetail(resp);
      // If a specific model ID returns 404 (unavailable to new keys) or 503 (model demand spike), try next Gemini Flash model
      if ((resp.status === 404 || resp.status === 503) && hasMoreModels) {
        continue;
      }
      throw new DirectGeminiError(lastErrorMessage, resp.status);
    }

    const body = (await resp.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    };
    const parts = body.candidates?.[0]?.content?.parts ?? [];
    answerText = parts
      .filter((p) => !p.thought && typeof p.text === "string")
      .map((p) => p.text as string)
      .filter(Boolean)
      .join("\n")
      .trim();

    if (answerText) {
      cachedWorkingModelByKey = { key: params.apiKey, model: modelId };
      break;
    }
  }

  if (!answerText) {
    throw new DirectGeminiError(
      lastErrorMessage || "Gemini API returned an empty response.",
      lastStatus || 502,
    );
  }

  const cards: ChatCardPayload[] =
    retrieval.isHotelQuery && retrieval.topHotels.length > 0
      ? retrieval.topHotels.slice(0, 4).map((h) => ({
          type: "hotel",
          data: {
            hotel_id: h.hotel_id,
            name: params.lang === "bn" ? h.name_bn : h.name_en,
            area: params.lang === "bn" ? h.area_bn : h.area_en,
            category: h.category,
            price_min_bdt: h.price_min_bdt,
            price_max_bdt: h.price_max_bdt,
            distance_to_beach_km: h.distance_to_beach_km,
            rating: h.rating,
            review_count: h.review_count,
          },
        }))
      : [];

  const sources: ChatSourcePayload[] =
    retrieval.isHotelQuery && retrieval.topHotels.length > 0
      ? [
          {
            label:
              params.lang === "bn"
                ? "কক্সবাজার ৪০০-হোটেল ডেটাসেট (নির্দেশনামূলক)"
                : "Cox's Bazar 400-Hotel Dataset (Indicative)",
            source_id: "hotels.json",
            is_verified: false,
          },
        ]
      : [];

  return {
    answer_text: formatAssistantMessage(answerText),
    language: params.lang,
    session_id: params.sessionId ?? null,
    cards,
    sources,
    severity: params.emergencyAlert ? params.emergencyAlert.severity : null,
    tool_calls_used: retrieval.isHotelQuery ? ["hotel_rag_400"] : [],
    fallback_used: false,
    safety_triggered: Boolean(params.emergencyAlert),
    is_ai_resting: false,
    emergency_alert: params.emergencyAlert ?? undefined,
  };
}

export function getConfiguredBackendUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim() || "";
  if (!configured) {
    return null;
  }
  if (typeof window !== "undefined") {
    const isRemoteHttps =
      window.location.protocol === "https:" &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1";
    if (
      isRemoteHttps &&
      (configured.startsWith("http://localhost") || configured.startsWith("http://127.0.0.1"))
    ) {
      return null;
    }
  }
  return configured.replace(/\/+$/, "");
}

export async function checkBackendHealth(): Promise<boolean> {
  const apiBase = getConfiguredBackendUrl();
  if (!apiBase) {
    return false;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const resp = await fetch(`${apiBase}/api/v1/health`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    return resp.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function sendChatMessage(
  params: SendChatMessageParams,
): Promise<SendChatMessageResult> {
  const trimmed = params.message.trim();
  const lang = detectQueryLanguage(trimmed, params.locale);
  const history = params.history ?? [];

  // 1. Immediate Pre-LLM Emergency Safety Check (renders 999 SOS banner alongside AI response)
  const emergencyAlert = checkEmergencySafety(trimmed, lang);

  // 2. Prompt injection guardrail
  if (hasClientPromptInjection(trimmed)) {
    return {
      payload: {
        answer_text:
          lang === "bn"
            ? "আমি শুধু কক্সবাজার ভ্রমণের তথ্যের বিষয়ে সাহায্য করতে পারি।"
            : "I can only assist with Cox's Bazar travel information.",
        language: lang,
        session_id: params.sessionId ?? null,
        cards: [],
        sources: [],
        severity: "warning",
        tool_calls_used: [],
        fallback_used: false,
        safety_triggered: Boolean(emergencyAlert),
        is_ai_resting: false,
        emergency_alert: emergencyAlert ?? undefined,
      },
    };
  }

  const sanitizedMessage = stripClientPii(trimmed);
  const resolvedKey = resolveClientGeminiApiKey();
  const apiBase = getConfiguredBackendUrl();
  let rateLimitRemaining: number | undefined;
  let backendFailureDetail: string | null = null;

  // 3. Try FastAPI Backend `/api/v1/chat/messages` when active (unless user explicitly overrode with a browser API key)
  if (apiBase && resolvedKey.source !== "user") {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (params.idToken) {
      headers["Authorization"] = `Bearer ${params.idToken}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), GEMINI_REQUEST_TIMEOUT_MS);

    try {
      const resp = await fetch(`${apiBase}/api/v1/chat/messages`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          message: trimmed,
          language: lang,
          session_id: params.sessionId ?? undefined,
          history: history.slice(-10).map((h) => ({
            role: h.role,
            content: stripClientPii(h.content.slice(0, 2000)),
          })),
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      const remHeader = resp.headers.get("X-RateLimit-Remaining");
      if (remHeader && !Number.isNaN(Number(remHeader))) {
        rateLimitRemaining = Number(remHeader);
      }

      if (!resp.ok) {
        const errBody = await resp.json().catch(() => null);
        const msgBn =
          errBody?.error?.message_bn || `ব্যাকএন্ড চ্যাট ত্রুটি (HTTP ${resp.status})।`;
        const msgEn =
          errBody?.error?.message_en || `Backend chat error (HTTP ${resp.status}).`;

        if (!resolvedKey.key && (resp.status === 400 || resp.status === 429)) {
          throw new ApiError({
            code: errBody?.error?.code || "CHAT_ERROR",
            messageBn: msgBn,
            messageEn: msgEn,
            status: resp.status,
          });
        }
        backendFailureDetail = lang === "bn" ? msgBn : msgEn;
      } else {
        const rawData = (await resp.json()) as Partial<ChatApiPayload>;
        const safeCards = Array.isArray(rawData.cards) ? rawData.cards : [];
        const safeSources = Array.isArray(rawData.sources) ? rawData.sources : [];
        const safeTools = Array.isArray(rawData.tool_calls_used) ? rawData.tool_calls_used : [];

        const backendPayload: ChatApiPayload = {
          answer_text:
            typeof rawData.answer_text === "string" && rawData.answer_text.trim()
              ? formatAssistantMessage(rawData.answer_text)
              : "",
          language: rawData.language === "en" || rawData.language === "bn" ? rawData.language : lang,
          session_id: rawData.session_id ?? null,
          cards: safeCards,
          sources: safeSources,
          severity: emergencyAlert?.severity ?? rawData.severity ?? null,
          tool_calls_used: safeTools,
          fallback_used: Boolean(rawData.fallback_used),
          safety_triggered: Boolean(rawData.safety_triggered || emergencyAlert),
          is_ai_resting: Boolean(rawData.is_ai_resting),
          emergency_alert: emergencyAlert ?? undefined,
        };

        // Only accept real online AI responses from backend (never offline RAG dumps)
        const isRealBackendAiResponse =
          Boolean(backendPayload.answer_text) &&
          !backendPayload.fallback_used &&
          !backendPayload.is_ai_resting &&
          (!rawData.safety_triggered || !resolvedKey.key);

        if (isRealBackendAiResponse) {
          return { payload: backendPayload, rateLimitRemaining };
        }

        if (backendPayload.fallback_used || backendPayload.is_ai_resting) {
          backendFailureDetail =
            lang === "bn"
              ? "ব্যাকএন্ডে Gemini AI সক্রিয় নেই বা কোটা পূর্ণ হয়েছে। অনুগ্রহ করে ⚙️ সেটিংস-এ আপনার Gemini API Key দিন।"
              : "Backend Gemini AI is unavailable or quota-limited. Please add a Gemini API key in ⚙️ Settings.";
        }
      }
    } catch (err: unknown) {
      clearTimeout(timer);
      if (err instanceof ApiError) {
        throw err;
      }
      // Backend unreachable -> proceed directly to Gemini REST API
    }
  }

  // 4. Direct Online Gemini REST API (`gemini-2.5-flash`)
  if (resolvedKey.key) {
    const aiPayload = await callDirectGeminiApi({
      apiKey: resolvedKey.key,
      sanitizedMessage,
      lang,
      history,
      sessionId: params.sessionId,
      emergencyAlert,
    });
    return { payload: aiPayload, rateLimitRemaining };
  }

  // 5. Neither active backend AI nor client Gemini API key is available -> surface clear error (never offline dump)
  if (backendFailureDetail) {
    throw new DirectGeminiError(backendFailureDetail, 503);
  }
  throw new MissingGeminiKeyError();
}
