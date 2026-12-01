import { ApiError } from "./api";
import {
  type OfflineChatCard,
  type OfflineChatSource,
  detectQueryLanguage,
  evaluateOfflineSafetyRule,
  resolveOfflineIntentBundle,
  runOfflineGroundedChat,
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
  status_note?: string;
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

const GEMINI_DIRECT_MODELS = [
  "gemini-2.5-flash",
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
  "gemini-flash-latest",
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

export function hasClientPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

let cachedTier0Context: string | null = null;

export function clearTier0GroundingCache(): void {
  cachedTier0Context = null;
}

async function buildTier0GroundingContext(): Promise<string> {
  if (cachedTier0Context) {
    return cachedTier0Context;
  }

  const [hotels, fares, placesPrimary, beachStatus, emergency] = await Promise.all([
    loadTier0Json<StaticHotel>("hotels.json"),
    loadTier0Json<StaticTransportRoute>("fares.json"),
    loadTier0Json<StaticPlace>("places.json"),
    loadTier0Json<StaticBeachStatus>("beach_status.json"),
    loadTier0Json<StaticEmergencyContact>("emergency.json"),
  ]);

  const places =
    placesPrimary.length > 0 ? placesPrimary : await loadTier0Json<StaticPlace>("nearby.json");

  const hotelLines = hotels.map(
    (h) =>
      `- ${h.name.en} / ${h.name.bn} (id=${h.hotel_id || h.id}, area=${h.area}): ৳${h.price_min_bdt}–৳${h.price_max_bdt}/night, rating=${h.rating}★, amenities=[${h.amenities.join(", ")}], address="${h.address.en}", verified=${h.is_verified}`,
  );

  const fareLines = fares.map(
    (f) =>
      `- ${f.origin.en} (${f.origin.bn}) -> ${f.destination.en} (${f.destination.bn}) [${f.vehicle_type}, ${f.fare_basis}, ${f.distance_km} km]: ৳${f.fare_min_bdt}–৳${f.fare_max_bdt} (${f.notes.en}), verified=${f.is_verified}`,
  );

  const placeLines = places.map(
    (p) =>
      `- ${p.name.en} / ${p.name.bn} (${p.category}): address="${p.address.en}" (${p.lat}°N, ${p.lon}°E), hours=${p.opening_hours}, verified=${p.is_verified}`,
  );

  const beachLines = beachStatus.map(
    (b) =>
      `- ${b.zone_name.en} (${b.zone_name.bn}, zone=${b.zone_id}): flag=${b.flag_colour.toUpperCase()} — ${b.note.en} (updated=${b.last_updated})`,
  );

  const emergencyLines = emergency.map(
    (e) => `- ${e.service.en} / ${e.service.bn}: number=${e.number} (status=${e.status})`,
  );

  cachedTier0Context = [
    "=== POTHSATHI TIER 0 COX'S BAZAR REFERENCE DATA ===",
    "KEY ZONES & GEOGRAPHY:",
    "- Kolatoli Beach & More (কলাতলী): Southern entry & main hotel belt (~21.4172°N, 91.9810°E); ~1.2 km south of Sugandha, ~3.5 km south of Laboni Point.",
    "- Sugandha Beach & Point (সুগন্ধা): Central beach zone (~21.4250°N, 91.9750°E) between Kolatoli (1.2 km) and Laboni Point (1.8 km); near Coast Guard & ATMs.",
    "- Laboni Beach & Point (লাবণী): Main town beach point (~21.4350°N, 91.9710°E), ~3.5 km north of Kolatoli More; adjacent to Tourist Police Outpost.",
    "- Himchari & Marine Drive (হিমছড়ি ও মেরিন ড্রাইভ): Scenic hill/waterfall coastal highway running south from Kolatoli towards Inani.",
    "- Inani Beach (ইনানী সৈকত): Coral-stone beach ~22.0 km south of Kolatoli More via Marine Drive.",
    "",
    "HOTELS (hotels.json):",
    ...(hotelLines.length > 0 ? hotelLines : ["- No hotel records loaded."]),
    "",
    "TRANSPORT ROUTES & FARES (fares.json):",
    ...(fareLines.length > 0 ? fareLines : ["- No fare records loaded."]),
    "",
    "NEARBY ESSENTIAL PLACES (nearby.json / places.json):",
    ...(placeLines.length > 0 ? placeLines : ["- No place records loaded."]),
    "",
    "BEACH SAFETY STATUS (beach_status.json):",
    ...(beachLines.length > 0 ? beachLines : ["- No beach status records loaded."]),
    "",
    "EMERGENCY CONTACTS (emergency.json):",
    ...(emergencyLines.length > 0 ? emergencyLines : ["- National Emergency Service: 999"]),
  ].join("\n");

  return cachedTier0Context;
}

function buildSystemInstruction(lang: Locale, groundingData: string): string {
  const coreRules =
    lang === "bn"
      ? [
          "তুমি পথসাথী (PothSathi), কক্সবাজার, বাংলাদেশের জন্য তৈরি একটি বুদ্ধিমান, বন্ধুত্বপূর্ণ এবং সত্যনিষ্ঠ দ্বিভাষিক ভ্রমণ সহকারী।",
          "নিয়মাবলী:",
          "১. ব্যবহারকারী বাংলায় প্রশ্ন করলে স্বাভাবিক ও প্রাঞ্জল বাংলায় উত্তর দাও; ইংরেজিতে প্রশ্ন করলে ইংরেজিতে উত্তর দাও।",
          "২. শুধুমাত্র কক্সবাজার ভ্রমণ, লোকেশন ও সৈকত এলাকা (কলাতলী, সুগন্ধা, লাবণী, হিমছড়ি, ইনানী, মেরিন ড্রাইভ), হোটেল, যাতায়াত ভাড়া, সৈকত নিরাপত্তা ও জোয়ার-ভাটা, ভ্রমণ পরিকল্পনা (যেমন ১–৩ দিনের ট্যুর প্ল্যান), স্থানীয় খাবার, কাছাকাছি জরুরি স্থান এবং জরুরি সেবা (৯৯৯) নিয়ে উত্তর দাও। কক্সবাজারের বাইরের অপ্রাসঙ্গিক বিষয়ে ভদ্রভাবে বলো যে তুমি শুধু কক্সবাজার ভ্রমণ বিষয়ে সাহায্য করতে পারো।",
          "৩. কখনো নিজের মনগড়া হোটেলের নাম, ফোন নম্বর, বা নির্দিষ্ট ভাড়া বানিয়ে বলো না। হোটেল, ভাড়া, সৈকত পতাকা ও জরুরি নম্বরের ক্ষেত্রে নিচের PothSathi Tier 0 ডাটাবেস ব্যবহার করো এবং verified=false হলে সেগুলোকে 'নমুনা / আনুমানিক' হিসেবে উল্লেখ করো।",
          "৪. ব্যবহারকারী ঠিক যে বিষয়ে জানতে চেয়েছে সরাসরি ও সুনির্দিষ্টভাবে সেটির উত্তর দাও—কখনোই একসাথে অপ্রাসঙ্গিক বুলেট পয়েন্ট ডাম্প করবে না। যেমন 'location' বা কোনো বীচ কোথায় জানতে চাইলে কক্সবাজারের প্রধান জোনগুলোর অবস্থান, দূরত্ব ও ল্যান্ডমার্ক সুন্দরভাবে বুঝিয়ে বলো; ভ্রমণ পরিকল্পনা চাইলে দিনভিত্তিক বাস্তবসম্মত পরিকল্পনা দাও।",
          "৫. জরুরি বিপদে অবিলম্বে জাতীয় জরুরি সেবা ৯৯৯ এ কল করতে বলো। কখনো ব্যবহারকারীর নাম, ফোন নম্বর বা ইমেইল জানতে চাইবে না।",
        ].join("\n")
      : [
          "You are PothSathi (পথসাথী), an intelligent, friendly, and truthful bilingual travel companion for Cox's Bazar, Bangladesh.",
          "RULES:",
          "1. Always respond naturally in the same language the user writes in (English or Bengali).",
          "2. Focus exclusively on Cox's Bazar travel: locations & beach zones (Kolatoli, Sugandha, Laboni, Himchari, Inani, Marine Drive), hotels, local transport & fares, beach safety & tides, multi-day travel itineraries, local seafood/dining, nearby essentials, and emergencies (999). Politely decline unrelated topics.",
          "3. NEVER invent hotel names, phone numbers, or exact fares. Ground specific hotels, fares, beach flags, and essential places strictly in the PothSathi Tier 0 dataset below, and note when figures are sample/indicative (verified=false).",
          "4. Answer the user's exact question conversationally and specifically—never dump unrelated generic tips. For example, if asked 'location' or where a beach is, clearly explain Cox's Bazar's key zones, landmarks, and distances; if asked for an itinerary, give a practical day-by-day plan.",
          "5. For emergencies, direct the user to call 999 immediately. Never ask for or mention personal data (name, email, phone).",
        ].join("\n");

  return `${coreRules}\n\n${groundingData}`;
}

function buildGeminiContents(
  history: ChatHistoryTurn[],
  currentSanitizedMessage: string,
): Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> {
  const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  const recent = history.slice(-9);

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

class DirectGeminiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "DirectGeminiError";
    this.status = status;
  }
}

async function callDirectGeminiApi(params: {
  apiKey: string;
  sanitizedMessage: string;
  rawMessage: string;
  lang: Locale;
  history: ChatHistoryTurn[];
  sessionId?: string | null;
}): Promise<ChatApiPayload> {
  const [groundingData, intentBundle] = await Promise.all([
    buildTier0GroundingContext(),
    resolveOfflineIntentBundle(params.rawMessage, params.lang),
  ]);

  const systemInstruction = buildSystemInstruction(params.lang, groundingData);
  const contents = buildGeminiContents(params.history, params.sanitizedMessage);

  const requestBody = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents,
    generationConfig: {
      temperature: 0.35,
      maxOutputTokens: 1536,
    },
  };

  let lastStatus = 0;
  let answerText = "";

  for (const modelId of GEMINI_DIRECT_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(
      params.apiKey,
    )}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    let resp: Response;
    try {
      resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });
    } catch {
      clearTimeout(timer);
      throw new DirectGeminiError("Network error reaching Gemini API", 0);
    } finally {
      clearTimeout(timer);
    }

    lastStatus = resp.status;
    if (resp.status === 404 || resp.status === 503) {
      continue;
    }
    if (!resp.ok) {
      throw new DirectGeminiError(`Gemini API HTTP ${resp.status}`, resp.status);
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
      break;
    }
  }

  if (!answerText) {
    throw new DirectGeminiError("Empty response from Gemini API", lastStatus || 502);
  }

  const shouldAttachCards =
    intentBundle.intent === "fare" ||
    intentBundle.intent === "hotel" ||
    intentBundle.intent === "location_nearby" ||
    intentBundle.intent === "beach_safety";

  const cards = shouldAttachCards ? intentBundle.cards : [];
  const sources =
    intentBundle.sources.length > 0
      ? intentBundle.sources
      : [
          {
            label: "PothSathi Cox's Bazar Tier 0 Dataset",
            source_id: "tier0/coxs_bazar_guide",
            is_verified: false,
          },
        ];

  return {
    answer_text: answerText,
    language: params.lang,
    session_id: params.sessionId ?? null,
    cards,
    sources,
    severity: null,
    tool_calls_used: intentBundle.toolCallsUsed,
    fallback_used: false,
    safety_triggered: false,
    is_ai_resting: false,
    status_note:
      params.lang === "bn"
        ? "Gemini AI (কক্সবাজারের লোকাল ডাটাবেস দ্বারা গ্রাউন্ডেড)"
        : "Powered by Gemini AI (grounded in Cox's Bazar local data)",
  };
}

function getReachableBackendUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim() || "";
  if (typeof window !== "undefined") {
    const isRemoteHttps =
      window.location.protocol === "https:" &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1";
    if (
      isRemoteHttps &&
      (!configured ||
        configured.startsWith("http://localhost") ||
        configured.startsWith("http://127.0.0.1"))
    ) {
      return null;
    }
  }
  return (configured || "http://localhost:8000").replace(/\/+$/, "");
}

export async function sendChatMessage(
  params: SendChatMessageParams,
): Promise<SendChatMessageResult> {
  const trimmed = params.message.trim();
  const lang = detectQueryLanguage(trimmed, params.locale);
  const history = params.history ?? [];

  // 1. Try FastAPI Backend first when configured / reachable
  const apiBase = getReachableBackendUrl();
  let rateLimitRemaining: number | undefined;

  if (apiBase) {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (params.idToken) {
      headers["Authorization"] = `Bearer ${params.idToken}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);

    try {
      const resp = await fetch(`${apiBase}/api/v1/chat/messages`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          message: trimmed,
          language: lang,
          session_id: params.sessionId ?? undefined,
          history: history.slice(-9).map((h) => ({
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
        if (resp.status === 400 || resp.status === 429) {
          const errBody = await resp.json().catch(() => null);
          const msgBn = errBody?.error?.message_bn || "অনুরোধ ব্যর্থ হয়েছে।";
          const msgEn = errBody?.error?.message_en || "Request failed.";
          throw new ApiError({
            code: errBody?.error?.code || "CHAT_ERROR",
            messageBn: msgBn,
            messageEn: msgEn,
            status: resp.status,
          });
        }
        // For 404 / 5xx on static or degraded host, fall through to Direct Gemini AI
      } else {
        const rawData = (await resp.json()) as Partial<ChatApiPayload>;
        const safeCards = Array.isArray(rawData.cards) ? rawData.cards : [];
        const safeSources = Array.isArray(rawData.sources) ? rawData.sources : [];
        const safeTools = Array.isArray(rawData.tool_calls_used) ? rawData.tool_calls_used : [];

        const backendPayload: ChatApiPayload = {
          answer_text:
            typeof rawData.answer_text === "string" && rawData.answer_text.trim()
              ? rawData.answer_text
              : "",
          language: rawData.language === "en" || rawData.language === "bn" ? rawData.language : lang,
          session_id: rawData.session_id ?? null,
          cards: safeCards,
          sources: safeSources,
          severity: rawData.severity ?? null,
          tool_calls_used: safeTools,
          fallback_used: Boolean(rawData.fallback_used),
          safety_triggered: Boolean(rawData.safety_triggered),
          is_ai_resting: Boolean(rawData.is_ai_resting),
          status_note: rawData.status_note,
        };

        // Return immediately if safety rule matched or backend produced a real Gemini response
        if (
          backendPayload.safety_triggered ||
          (backendPayload.answer_text &&
            !backendPayload.fallback_used &&
            !backendPayload.is_ai_resting)
        ) {
          return { payload: backendPayload, rateLimitRemaining };
        }

        // If backend fell back (e.g., backend has no Gemini key) AND client has a Gemini key, upgrade via Direct Gemini
        const clientKey = resolveClientGeminiApiKey().key;
        if (!clientKey && backendPayload.answer_text && !backendPayload.is_ai_resting) {
          return { payload: backendPayload, rateLimitRemaining };
        }
      }
    } catch (err: unknown) {
      clearTimeout(timer);
      if (err instanceof ApiError) {
        throw err;
      }
      // Network error / backend not running -> seamlessly continue to Direct Gemini AI
    }
  }

  // 2. Pre-LLM Safety Rules & Guardrails before Direct Gemini REST API (D6, D13, D14)
  const safetyRes = evaluateOfflineSafetyRule(trimmed, lang);
  if (safetyRes) {
    return { payload: safetyRes, rateLimitRemaining };
  }

  if (hasClientPromptInjection(trimmed)) {
    return {
      payload: {
        answer_text:
          lang === "bn"
            ? "আমি শুধু কক্সবাজার ভ্রমণের যাচাইকৃত তথ্য দিয়ে সাহায্য করতে পারি।"
            : "I can only assist with verified Cox's Bazar travel information.",
        language: lang,
        session_id: params.sessionId ?? null,
        cards: [],
        sources: [],
        severity: "warning",
        tool_calls_used: [],
        fallback_used: false,
        safety_triggered: false,
        is_ai_resting: false,
      },
      rateLimitRemaining,
    };
  }

  // 3. Direct Gemini 2.5 Flash REST API (works on GitHub Pages & standalone Next.js)
  const resolvedKey = resolveClientGeminiApiKey();
  let geminiErrorStatus: number | null = null;

  if (resolvedKey.key) {
    try {
      const sanitizedMessage = stripClientPii(trimmed);
      const aiPayload = await callDirectGeminiApi({
        apiKey: resolvedKey.key,
        sanitizedMessage,
        rawMessage: trimmed,
        lang,
        history,
        sessionId: params.sessionId,
      });
      return { payload: aiPayload, rateLimitRemaining };
    } catch (err: unknown) {
      if (err instanceof DirectGeminiError) {
        geminiErrorStatus = err.status;
      }
    }
  }

  // 4. Smart Intent-Filtered Offline Fallback (no internet or missing/invalid API key)
  const offlineRes = await runOfflineGroundedChat(trimmed, params.locale);
  if (geminiErrorStatus === 400 || geminiErrorStatus === 403) {
    offlineRes.status_note =
      lang === "bn"
        ? "প্রদত্ত Gemini API Key সঠিক নয় — ⚙️ সেটিংস থেকে কী যাচাই করুন (অফলাইন ডাটাবেস ব্যবহৃত)"
        : "Gemini API key was rejected — check ⚙️ Settings (showing offline database)";
  } else if (geminiErrorStatus === 429) {
    offlineRes.status_note =
      lang === "bn"
        ? "Gemini API কোটা পূর্ণ হয়েছে — অফলাইন ডাটাবেস থেকে তথ্য দেখানো হচ্ছে"
        : "Gemini API quota reached — showing verified offline database";
  }

  return {
    payload: {
      ...offlineRes,
      session_id: params.sessionId ?? offlineRes.session_id ?? null,
    },
    rateLimitRemaining,
  };
}
