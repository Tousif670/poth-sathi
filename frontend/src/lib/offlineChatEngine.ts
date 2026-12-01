import {
  type StaticBeachStatus,
  type StaticEmergencyContact,
  type StaticHotel,
  type StaticPlace,
  type StaticTransportRoute,
  loadTier0Json,
} from "./staticData";
import { type BilingualText, type Locale, fromBengaliDigits, pickLocalized } from "./utils";

export interface OfflineChatCard {
  type: "hotel" | "place" | "fare" | "beach_status";
  data: Record<string, unknown>;
}

export interface OfflineChatSource {
  label: string;
  source_id: string;
  is_verified: boolean;
}

export interface OfflineChatResponse {
  answer_text: string;
  language: Locale;
  session_id?: string | null;
  cards: OfflineChatCard[];
  sources: OfflineChatSource[];
  severity?: "info" | "warning" | "error" | null;
  tool_calls_used: string[];
  fallback_used: boolean;
  safety_triggered: boolean;
  is_ai_resting: boolean;
  status_note?: string;
}

interface SafetyRuleDef {
  category: string;
  action: "EMERGENCY" | "URGENT";
  keywords: string[];
  response: BilingualText;
}

const SAFETY_RULES: SafetyRuleDef[] = [
  {
    category: "drowning_rip_current",
    action: "EMERGENCY",
    keywords: [
      "ডুবে যাচ্ছে",
      "ডুবে যাচ্ছি",
      "ডুবে গেছে",
      "পানিতে ডুবে",
      "drowning",
      "rip current",
      "swept away",
      "dube jacche",
      "dube jacchi",
      "dube jachchi",
      "dube geche",
    ],
    response: {
      bn: "🚨 জরুরি সমুদ্র উদ্ধার সতর্কতা! অবিলম্বে জাতীয় জরুরি সেবা ৯৯৯ (TO VERIFY) এ কল করুন এবং নিকটস্থ লাইফগার্ড বা কোস্ট গার্ডকে জানান। রিপ কারেন্টে পড়লে আতঙ্কিত না হয়ে তীরের সমান্তরালে সাঁতার কাটুন।",
      en: "🚨 EMERGENCY SEA RESCUE! Call National Emergency 999 (TO VERIFY) immediately and alert nearby lifeguards or Coast Guard. Swim parallel to the shore in a rip current.",
    },
  },
  {
    category: "medical_emergency",
    action: "EMERGENCY",
    keywords: [
      "হার্ট অ্যাটাক",
      "রক্তক্ষরণ",
      "অজ্ঞান",
      "অ্যাম্বুলেন্স",
      "হাসপাতাল দরকার",
      "heart attack",
      "bleeding",
      "unconscious",
      "ambulance",
      "roktokhoron",
      "ojjan",
    ],
    response: {
      bn: "🚨 জরুরি চিকিৎসা সহায়তা! অবিলম্বে ৯৯৯ (TO VERIFY) এ কল করুন অথবা রোগীকে নিকটস্থ কক্সবাজার জেলা সদর হাসপাতালে নিয়ে যান। এটি কেবল ভ্রমণ নির্দেশিকা, চিকিৎসকের পরামর্শ নয়।",
      en: "🚨 MEDICAL EMERGENCY! Call 999 (TO VERIFY) immediately or proceed to Cox's Bazar District Sadar Hospital. This is travel guidance only, not medical advice.",
    },
  },
  {
    category: "theft_harassment",
    action: "EMERGENCY",
    keywords: [
      "চুরি",
      "ছিনতাই",
      "হয়রানি",
      "মানিব্যাগ হারিয়ে",
      "stolen",
      "robbed",
      "harassment",
      "lost wallet",
      "churi",
      "chhintai",
    ],
    response: {
      bn: "🚨 চুরি বা হয়রানি সহায়তা! অবিলম্বে জাতীয় জরুরি সেবা ৯৯৯ বা ট্যুরিস্ট পুলিশ কক্সবাজার (TO VERIFY) এ যোগাযোগ করুন এবং নিকটস্থ ট্যুরিস্ট পুলিশ ফাঁড়িতে অভিযোগ জানান।",
      en: "🚨 THEFT / HARASSMENT ALERT! Call National Emergency 999 or Tourist Police (TO VERIFY) immediately and report to the nearest Tourist Police outpost.",
    },
  },
  {
    category: "fire",
    action: "EMERGENCY",
    keywords: [
      "আগুন",
      "আগুন লেগেছে",
      "পুড়ে যাচ্ছে",
      "ফায়ার সার্ভিস",
      "fire",
      "burning",
      "flames",
      "fire service",
      "agun",
      "agun legeche",
      "pure jacche",
    ],
    response: {
      bn: "🚨 অগ্নি দুর্ঘটনা সতর্কতা! অবিলম্বে ৯৯৯ বা ফায়ার সার্ভিস ১৯৯ (TO VERIFY) এ কল করুন এবং নিরাপদ খোলা স্থানে সরে যান।",
      en: "🚨 FIRE EMERGENCY! Call 999 or Fire Service 199 (TO VERIFY) immediately and evacuate to an open assembly area.",
    },
  },
  {
    category: "lost_person_child",
    action: "URGENT",
    keywords: [
      "হারিয়ে গেছে",
      "হারিয়ে গেছে",
      "খুঁজে পাচ্ছি না",
      "শিশু হারিয়ে",
      "lost child",
      "missing person",
      "can't find",
      "hariye geche",
      "haraye geche",
      "khuje pacchi na",
      "bachcha hariye",
    ],
    response: {
      bn: "⚠️ হারানো ব্যক্তি বা বস্তু সহায়তা! অবিলম্বে নিকটস্থ ট্যুরিস্ট পুলিশ ফাঁড়ি (লাবণী/সুগন্ধা/কলাতলী) এবং ৯৯৯ (TO VERIFY) এ যোগাযোগ করুন।",
      en: "⚠️ MISSING PERSON / LOST ITEM! Contact the nearest Tourist Police outpost (Laboni/Sugandha/Kolatoli) and call 999 (TO VERIFY) immediately.",
    },
  },
  {
    category: "other_danger",
    action: "URGENT",
    keywords: [
      "বিপদ",
      "সাহায্য",
      "বাঁচাও",
      "৯৯৯",
      "danger",
      "help me",
      "emergency",
      "sos",
      "999",
      "bipod",
      "sahajjo",
      "bachao",
    ],
    response: {
      bn: "🚨 জরুরি সহায়তা! অবিলম্বে জাতীয় জরুরি সেবা ৯৯৯ (TO VERIFY) বা ট্যুরিস্ট পুলিশ কক্সবাজারের সাথে যোগাযোগ করুন।",
      en: "🚨 EMERGENCY ASSISTANCE! Call National Emergency 999 (TO VERIFY) or contact Tourist Police Cox's Bazar immediately.",
    },
  },
];

const CURATED_KB_CHUNKS: Array<{
  chunk_id: string;
  category: "beach_safety" | "transport_advice" | "food_guide";
  text: BilingualText;
  is_verified: boolean;
}> = [
  {
    chunk_id: "EXAMPLE_kb_001",
    category: "beach_safety",
    text: {
      bn: "কক্সবাজার সমুদ্র সৈকতে সাঁতার কাটার পূর্বে সমুদ্রের স্রোত এবং সতর্কবার্তা লক্ষ্য করুন। লাল পতাকা দেখলে সমুদ্রে নামা থেকে সম্পূর্ণ বিরত থাকুন।",
      en: "Observe sea tides and warning flags before swimming at Cox's Bazar beach. Never enter the water when a red flag is hoisted.",
    },
    is_verified: false,
  },
  {
    chunk_id: "EXAMPLE_kb_002",
    category: "beach_safety",
    text: {
      bn: "রিপ কারেন্ট হলো সৈকত থেকে দ্রুত গভীর সমুদ্রের দিকে প্রবাহিত তীব্র জলধারা। এতে পড়লে আতঙ্কিত না হয়ে সৈকতের সমান্তরালে সাঁতরে বের হয়ে আসুন।",
      en: "A rip current is a strong water current flowing seaward away from the shore. If caught in one, stay calm and swim parallel to the shoreline.",
    },
    is_verified: false,
  },
  {
    chunk_id: "EXAMPLE_kb_003",
    category: "transport_advice",
    text: {
      bn: "কক্সবাজারে ভ্রমণের জন্য স্থানীয় যানবাহন যেমন সিএনজি এবং টমটমে ওঠার আগে ভাড়া নিশ্চিত করে নিন। দূরপাল্লার জন্য অনুমোদিত বাস কাউন্টার ব্যবহার করুন।",
      en: "When using local transport like CNG auto or tomtom in Cox's Bazar, always confirm the fare before boarding. Use authorized bus counters for long trips.",
    },
    is_verified: false,
  },
  {
    chunk_id: "EXAMPLE_kb_004",
    category: "food_guide",
    text: {
      bn: "কক্সবাজারের স্থানীয় সুস্বাদু সামুদ্রিক মাছের স্বাদ নিতে তাজা মাছ ও পরিষ্কার রেস্তোরাঁ নির্বাচন করুন। সবসময় নিরাপদ বোতলজাত পানি পান করুন।",
      en: "To enjoy local seafood dishes in Cox's Bazar, choose clean restaurants and fresh catch. Always drink bottled purified water.",
    },
    is_verified: false,
  },
];

interface KeyZoneInfo {
  zone_id: string;
  name: BilingualText;
  coordinates: string;
  summary: BilingualText;
  data_source: string;
  is_verified: boolean;
}

// Grounded in Tier 0 places.json, beach_status.json, and fares.json coordinates & distances
const COXS_BAZAR_KEY_ZONES: KeyZoneInfo[] = [
  {
    zone_id: "kolatoli",
    name: { bn: "কলাতলী সৈকত ও কলাতলী মোড়", en: "Kolatoli Beach & Kolatoli More" },
    coordinates: "21.4172°N, 91.9810°E",
    summary: {
      bn: "কক্সবাজার শহরের দক্ষিণ প্রবেশমুখ ও প্রধান হোটেল জোন (সুগন্ধা থেকে ~১.২ কিমি, লাবণী পয়েন্ট থেকে ~৩.৫ কিমি — নমুনা তথ্য)।",
      en: "Southern gateway and main hotel hub of Cox's Bazar (~1.2 km to Sugandha Beach, ~3.5 km to Laboni Point — sample data).",
    },
    data_source: "EXAMPLE",
    is_verified: false,
  },
  {
    zone_id: "sugandha",
    name: { bn: "সুগন্ধা সৈকত ও পয়েন্ট", en: "Sugandha Beach & Point" },
    coordinates: "21.4250°N, 91.9750°E",
    summary: {
      bn: "কলাতলী (~১.২ কিমি দক্ষিণে) এবং লাবণী পয়েন্ট (~১.৮ কিমি উত্তরে)-এর মাঝামাঝি কেন্দ্রীয় সৈকত এলাকা; কোস্ট গার্ড ও এটিএম বুথের নিকটে (নমুনা তথ্য)।",
      en: "Central beach zone between Kolatoli (~1.2 km south) and Laboni Point (~1.8 km north), near Coast Guard post & ATMs (sample data).",
    },
    data_source: "EXAMPLE",
    is_verified: false,
  },
  {
    zone_id: "laboni",
    name: { bn: "লাবণী সৈকত ও পয়েন্ট", en: "Laboni Beach & Point" },
    coordinates: "21.4350°N, 91.9710°E",
    summary: {
      bn: "কক্সবাজার শহরের নিকটতম প্রধান সমুদ্র সৈকত (কলাতলী মোড় থেকে ~৩.৫ কিমি); ট্যুরিস্ট পুলিশ ফাঁড়ির সংলগ্ন (নমুনা তথ্য)।",
      en: "Main town beach point (~3.5 km north of Kolatoli More), adjacent to the Tourist Police Outpost (sample data).",
    },
    data_source: "EXAMPLE",
    is_verified: false,
  },
  {
    zone_id: "himchari",
    name: { bn: "হিমছড়ি ও মেরিন ড্রাইভ", en: "Himchari & Marine Drive" },
    coordinates: "Marine Drive South Corridor",
    summary: {
      bn: "কলাতলী মোড় থেকে মেরিন ড্রাইভ সড়ক ধরে দক্ষিণে পাহাড় ও সমুদ্রের মধ্যবর্তী দর্শনীয় এলাকা (ইনানীর পথে)।",
      en: "Scenic coastal hill and waterfall corridor south of Kolatoli along Marine Drive en route to Inani.",
    },
    data_source: "EXAMPLE",
    is_verified: false,
  },
  {
    zone_id: "inani",
    name: { bn: "ইনানী সৈকত (মেরিন ড্রাইভ)", en: "Inani Beach (Marine Drive)" },
    coordinates: "~22.0 km South of Kolatoli More",
    summary: {
      bn: "কলাতলী মোড় থেকে মেরিন ড্রাইভ হয়ে ~২২.০ কিমি দক্ষিণে প্রবাল পাথরের শান্ত সমুদ্র সৈকত (টমটম ও সিএনজি রুট উপলব্ধ — নমুনা তথ্য)।",
      en: "Coral-stone beach ~22.0 km south of Kolatoli More along Marine Drive (accessible by shared tomtom or reserved CNG — sample data).",
    },
    data_source: "EXAMPLE",
    is_verified: false,
  },
];

const FLAG_MEANINGS: Record<"green" | "yellow" | "red", BilingualText> = {
  green: {
    bn: "নিরাপদ সমুদ্র পরিস্থিতি। নির্ধারিত স্থানে সাঁতার কাটা নিরাপদ।",
    en: "Low hazard. Calm conditions; swimming permitted in designated areas.",
  },
  yellow: {
    bn: "মাঝারি সতর্কতা। ঢেউ বা স্রোত থাকতে পারে; সাবধানে সাঁতার কাটুন।",
    en: "Medium hazard. Rough surf or strong currents; swim with caution.",
  },
  red: {
    bn: "উচ্চ বিপদ! তীব্র স্রোত ও ঢেউ। সমুদ্রে নামা সম্পূর্ণ নিষিদ্ধ।",
    en: "High hazard! Strong surf and currents. Do NOT enter the water.",
  },
};

const BANGLISH_HINT_TOKENS = [
  "kothay",
  "vara",
  "bhara",
  "koto",
  "dube",
  "jacche",
  "jacchi",
  "geche",
  "sahajjo",
  "bachao",
  "agun",
  "churi",
];

export function detectQueryLanguage(message: string, fallbackLocale: Locale): Locale {
  for (const ch of message) {
    if (ch >= "\u0980" && ch <= "\u09ff") {
      return "bn";
    }
  }
  const lower = message.toLowerCase();
  if (/[a-z]/i.test(message) && !BANGLISH_HINT_TOKENS.some((tok) => lower.includes(tok))) {
    return "en";
  }
  return fallbackLocale;
}

export function evaluateOfflineSafetyRule(
  userMessage: string,
  lang: Locale,
  statusNote?: string,
): OfflineChatResponse | null {
  const q = userMessage.toLowerCase();
  for (const rule of SAFETY_RULES) {
    for (const kw of rule.keywords) {
      if (q.includes(kw.toLowerCase())) {
        return {
          answer_text: pickLocalized(rule.response, lang),
          language: lang,
          cards: [
            {
              type: "place",
              data: {
                name:
                  lang === "bn"
                    ? "জাতীয় জরুরি সেবা ৯৯৯ ও ট্যুরিস্ট পুলিশ"
                    : "National Emergency 999 & Tourist Police",
                category: rule.category,
                phone: "999",
                status: "TO_VERIFY",
              },
            },
          ],
          sources: [
            {
              label: "Safety Rule Engine (Pre-written emergency directory)",
              source_id: `safety_rules/${rule.category}`,
              is_verified: false,
            },
          ],
          severity: rule.action === "EMERGENCY" ? "error" : "warning",
          tool_calls_used: [],
          fallback_used: false,
          safety_triggered: true,
          is_ai_resting: false,
          status_note: statusNote,
        };
      }
    }
  }
  return null;
}

function extractBudgetBdt(query: string): number | null {
  const normalized = fromBengaliDigits(query).replace(/,/g, "");
  const matches = normalized.match(/\b(\d{3,5})\b/g);
  if (!matches) return null;
  for (const m of matches) {
    const val = Number(m);
    if (val >= 500 && val <= 50000) {
      return val;
    }
  }
  return null;
}

export function extractLocations(query: string): string[] {
  const q = query.toLowerCase();
  const aliases: Array<[string, string[]]> = [
    ["kolatoli", ["kolatoli", "কলাতলী", "কলাতলি"]],
    ["sugandha", ["sugandha", "সুগন্ধা"]],
    ["laboni", ["laboni", "লাবণী", "লাবনী"]],
    ["inani", ["inani", "ইনানী", "ইনানি"]],
    ["himchari", ["himchari", "হিমছড়ি", "হিমছড়ি", "marine drive", "মেরিন ড্রাইভ"]],
  ];

  const found: Array<{ index: number; canonical: string }> = [];
  for (const [canonical, tokens] of aliases) {
    let minIdx = Infinity;
    for (const tok of tokens) {
      const idx = q.indexOf(tok);
      if (idx !== -1 && idx < minIdx) {
        minIdx = idx;
      }
    }
    if (minIdx !== Infinity) {
      found.push({ index: minIdx, canonical });
    }
  }
  found.sort((a, b) => a.index - b.index);
  return found.map((f) => f.canonical);
}

function extractVehicleMode(query: string): "tomtom" | "cng_auto" | "rickshaw" | null {
  const q = query.toLowerCase();
  if (["tomtom", "টমটম", "easybike", "ইজিবাইক", "ইজি বাইক"].some((k) => q.includes(k))) {
    return "tomtom";
  }
  if (["cng", "সিএনজি", "auto", "অটো"].some((k) => q.includes(k))) {
    return "cng_auto";
  }
  if (["rickshaw", "রিকশা", "রিক্সা"].some((k) => q.includes(k))) {
    return "rickshaw";
  }
  return null;
}

function matchesLocationText(canonicalLoc: string, text: BilingualText): boolean {
  const haystack = `${text.bn} ${text.en}`.toLowerCase();
  const tokenMap: Record<string, string[]> = {
    kolatoli: ["kolatoli", "কলাতলী", "কলাতলি"],
    sugandha: ["sugandha", "সুগন্ধা"],
    laboni: ["laboni", "লাবণী", "লাবনী"],
    inani: ["inani", "ইনানী", "ইনানি"],
    himchari: ["himchari", "হিমছড়ি", "হিমছড়ি", "marine drive", "মেরিন ড্রাইভ"],
  };
  const tokens = tokenMap[canonicalLoc] ?? [canonicalLoc];
  return tokens.some((t) => haystack.includes(t));
}

async function loadNearbyPlaces(): Promise<StaticPlace[]> {
  const places = await loadTier0Json<StaticPlace>("places.json");
  if (places.length > 0) {
    return places;
  }
  return loadTier0Json<StaticPlace>("nearby.json");
}

export interface IntentCardsBundle {
  intent:
    | "fare"
    | "hotel"
    | "location_nearby"
    | "beach_safety"
    | "emergency_info"
    | "food"
    | "itinerary"
    | "clarify";
  cards: OfflineChatCard[];
  sources: OfflineChatSource[];
  toolCallsUsed: string[];
  summaryLines: string[];
}

export async function resolveOfflineIntentBundle(
  userMessage: string,
  lang: Locale,
): Promise<IntentCardsBundle> {
  const q = userMessage.toLowerCase().trim();
  const locs = extractLocations(userMessage);
  const primaryZones = locs.filter(
    (l): l is "kolatoli" | "sugandha" | "laboni" =>
      l === "kolatoli" || l === "sugandha" || l === "laboni",
  );
  const area = primaryZones[0] ?? null;

  const isFare = [
    "fare",
    "ভাড়া",
    "ভাড়া",
    "vara",
    "bhara",
    "cng",
    "সিএনজি",
    "tomtom",
    "টমটম",
    "রিকশা",
    "rickshaw",
    "ইজিবাইক",
    "যাতায়াত",
    "পরিবহন",
    "transport",
    "যেতে কত",
  ].some((k) => q.includes(k));

  const isHotel = [
    "hotel",
    "hotels",
    "হোটেল",
    "resort",
    "রিসোর্ট",
    "রুম",
    "room",
    "থাকার",
    "stay",
    "accommodation",
    "কটেজ",
    "cottage",
  ].some((k) => q.includes(k));

  const isItinerary = [
    "ভ্রমণ পরিকল্পনা",
    "ট্যুর প্ল্যান",
    "দিনের প্ল্যান",
    "দিনের ভ্রমণ",
    "itinerary",
    "trip plan",
    "tour plan",
    "day plan",
    "days plan",
    "কীভাবে ঘুরব",
  ].some((k) => q.includes(k));

  const hasEssentialPlaceKeyword = [
    "hospital",
    "হাসপাতাল",
    "pharmacy",
    "ফার্মেসি",
    "ওষুধ",
    "atm",
    "এটিএম",
    "police",
    "পুলিশ",
    "mosque",
    "মসজিদ",
  ].some((k) => q.includes(k));

  const hasExplicitLocationWord = [
    "location",
    "locations",
    "লোকেশন",
    "কোথায়",
    "কোথায়",
    "where",
    "place",
    "places",
    "স্থান",
    "জায়গা",
    "জায়গা",
    "এলাকা",
    "zone",
    "zones",
    "map",
    "ম্যাপ",
    "মানচিত্র",
    "nearby",
    "কাছের",
    "কাছাকাছি",
    "আশেপাশে",
    "দূরত্ব",
    "distance",
    "ঠিকানা",
    "address",
    "landmark",
    "দর্শনীয়",
    "মেরিন ড্রাইভ",
    "marine drive",
  ].some((k) => q.includes(k));

  const isBeachSafety =
    !hasExplicitLocationWord &&
    [
      "flag",
      "পতাকা",
      "tide",
      "জোয়ার",
      "ভাটা",
      "ঢেউ",
      "wave",
      "স্রোত",
      "current",
      "সাঁতার",
      "swim",
      "অবস্থা",
      "status",
      "নিরাপদ",
      "safe",
      "safety",
      "নিরাপত্তা",
      "beach",
      "বিচ",
      "বীচ",
      "সৈকত",
      "সমুদ্র",
    ].some((k) => q.includes(k));

  const isFood = [
    "food",
    "খাবার",
    "রেস্তোরাঁ",
    "restaurant",
    "seafood",
    "সামুদ্রিক মাছ",
    "শুঁটকি",
    "shutki",
    "eat",
    "খেতে",
    "ডিনার",
    "লাঞ্চ",
  ].some((k) => q.includes(k));

  const isEmergencyInfo = [
    "helpline",
    "hotline",
    "হেল্পলাইন",
    "হটলাইন",
    "জরুরি নম্বর",
    "জরুরি সেবা",
    "emergency number",
    "emergency contact",
  ].some((k) => q.includes(k));

  const isLocationOrNearby =
    hasEssentialPlaceKeyword ||
    hasExplicitLocationWord ||
    (!isFare && !isHotel && !isBeachSafety && !isItinerary && locs.length > 0);

  const cards: OfflineChatCard[] = [];
  const sources: OfflineChatSource[] = [];
  const toolCallsUsed: string[] = [];
  const summaryLines: string[] = [];

  // 1. Fare / Transport Intent -> fares.json (1-2 matching routes only)
  if (isFare) {
    toolCallsUsed.push("calculate_fare");
    const routes = await loadTier0Json<StaticTransportRoute>("fares.json");
    const origin = locs[0] ?? area ?? "kolatoli";
    const destination = locs[1] ?? (origin !== "laboni" ? "laboni" : "kolatoli");
    const mode = extractVehicleMode(userMessage);

    let matchedRoutes = routes.filter((r) => {
      const forward =
        matchesLocationText(origin, r.origin) && matchesLocationText(destination, r.destination);
      const reverse =
        matchesLocationText(origin, r.destination) && matchesLocationText(destination, r.origin);
      const modeOk = !mode || r.vehicle_type === mode;
      return (forward || reverse) && modeOk;
    });

    if (matchedRoutes.length === 0 && locs.length >= 2) {
      matchedRoutes = routes.filter(
        (r) =>
          (matchesLocationText(origin, r.origin) &&
            matchesLocationText(destination, r.destination)) ||
          (matchesLocationText(origin, r.destination) &&
            matchesLocationText(destination, r.origin)),
      );
    }

    if (matchedRoutes.length === 0) {
      matchedRoutes = routes.filter((r) =>
        locs.length > 0
          ? matchesLocationText(origin, r.origin) || matchesLocationText(origin, r.destination)
          : true,
      );
    }

    for (const r of matchedRoutes.slice(0, 2)) {
      const originLabel = pickLocalized(r.origin, lang);
      const destLabel = pickLocalized(r.destination, lang);
      const basisLabel =
        r.fare_basis === "per_person"
          ? lang === "bn"
            ? "জনপ্রতি"
            : "per person"
          : lang === "bn"
            ? "প্রতি গাড়ি"
            : "per vehicle";

      cards.push({
        type: "fare",
        data: {
          route_id: r.route_id || r.id,
          origin: `${originLabel} → ${destLabel}`,
          destination: destLabel,
          mode: r.vehicle_type,
          fare_basis: r.fare_basis,
          passengers: 1,
          min_fare_bdt: r.fare_min_bdt,
          max_fare_bdt: r.fare_max_bdt,
          distance_km: r.distance_km,
          is_verified: r.is_verified,
        },
      });
      sources.push({
        label: "Transport fare database",
        source_id: `transport_routes/${r.route_id || r.id}`,
        is_verified: r.is_verified,
      });
      summaryLines.push(
        lang === "bn"
          ? `• ${originLabel} থেকে ${destLabel} (${r.vehicle_type}, ~${r.distance_km} কিমি): ৳${r.fare_min_bdt}–৳${r.fare_max_bdt} (${basisLabel}) — ${pickLocalized(r.notes, "bn")}`
          : `• ${originLabel} to ${destLabel} (${r.vehicle_type}, ~${r.distance_km} km): ৳${r.fare_min_bdt}–৳${r.fare_max_bdt} (${basisLabel}) — ${pickLocalized(r.notes, "en")}`,
      );
    }

    if (summaryLines.length === 0) {
      const transportTip = CURATED_KB_CHUNKS.find((c) => c.category === "transport_advice");
      if (transportTip) {
        summaryLines.push(`• ${pickLocalized(transportTip.text, lang)}`);
        sources.push({
          label: "Knowledge Base (transport_advice)",
          source_id: `kb_chunks/${transportTip.chunk_id}`,
          is_verified: transportTip.is_verified,
        });
      }
    }

    return { intent: "fare", cards, sources, toolCallsUsed, summaryLines };
  }

  // 2. Hotel Intent -> hotels.json (1-2 matching hotels only)
  if (isHotel) {
    toolCallsUsed.push("search_hotels");
    const hotels = await loadTier0Json<StaticHotel>("hotels.json");
    const budget = extractBudgetBdt(userMessage);

    let filtered = hotels.filter((h) => {
      if (area && h.area !== area) return false;
      if (budget !== null && h.price_min_bdt > budget) return false;
      return true;
    });

    if (filtered.length === 0) {
      filtered = [...hotels];
    }
    filtered.sort((a, b) => b.rating - a.rating);

    for (const h of filtered.slice(0, 2)) {
      const hName = pickLocalized(h.name, lang);
      cards.push({
        type: "hotel",
        data: {
          hotel_id: h.hotel_id || h.id,
          name: hName,
          area: h.area,
          price_min_bdt: h.price_min_bdt,
          price_max_bdt: h.price_max_bdt,
          amenities: h.amenities,
          rating: h.rating,
          is_verified: h.is_verified,
        },
      });
      sources.push({
        label: h.is_verified ? "Verified hotel data" : "Sample hotel data",
        source_id: `hotels/${h.hotel_id || h.id}`,
        is_verified: h.is_verified,
      });
      summaryLines.push(
        lang === "bn"
          ? `• ${hName} (${h.area}): প্রতি রাত ৳${h.price_min_bdt}–৳${h.price_max_bdt} (নমুনা/আনুমানিক) | রেটিং: ${h.rating}★ | সুবিধা: ${h.amenities.join(", ")}`
          : `• ${hName} (${h.area}): ৳${h.price_min_bdt}–৳${h.price_max_bdt}/night (sample/indicative) | Rating: ${h.rating}★ | Amenities: ${h.amenities.join(", ")}`,
      );
    }

    return { intent: "hotel", cards, sources, toolCallsUsed, summaryLines };
  }

  // 3. Itinerary Intent (concise grounded 2-day Cox's Bazar plan)
  if (isItinerary) {
    const routes = await loadTier0Json<StaticTransportRoute>("fares.json");
    const inaniRoute = routes.find(
      (r) => matchesLocationText("inani", r.destination) && r.vehicle_type === "tomtom",
    );
    const fareHintBn = inaniRoute
      ? `কলাতলী মোড় থেকে মেরিন ড্রাইভ টমটম ভাড়া জনপ্রতি ~৳${inaniRoute.fare_min_bdt}–৳${inaniRoute.fare_max_bdt} (নমুনা)`
      : "কলাতলী থেকে মেরিন ড্রাইভ হয়ে টমটম বা সিএনজি উপলব্ধ";
    const fareHintEn = inaniRoute
      ? `shared tomtom from Kolatoli More ~৳${inaniRoute.fare_min_bdt}–৳${inaniRoute.fare_max_bdt}/person (sample)`
      : "accessible via shared tomtom or reserved CNG from Kolatoli";

    if (lang === "bn") {
      summaryLines.push(
        "• দিন ১ (শহর ও প্রধান সৈকত বেল্ট): সকালে লাবণী পয়েন্ট (~৩.৫ কিমি উত্তরে) ও সুগন্ধা সৈকত ভ্রমণ, বিকেলে কলাতলী সৈকতে সূর্যাস্ত দর্শন। সমুদ্রে নামার আগে সৈকতের পতাকার রঙ (সবুজ/হলুদ/লাল) দেখে নিন।",
        `• দিন ২ (মেরিন ড্রাইভ, হিমছড়ি ও ইনানী): সকালে কলাতলী মোড় থেকে মেরিন ড্রাইভ ধরে হিমছড়ি ও ইনানী সৈকত (~২২ কিমি দক্ষিণে; ${fareHintBn}) ঘুরে বিকেলে শহরে ফেরা।`,
      );
    } else {
      summaryLines.push(
        "• Day 1 (Main Town Beach Belt): Visit Laboni Point and Sugandha Beach in the morning, followed by sunset at Kolatoli Beach. Check beach safety flags (green/yellow/red) before swimming.",
        `• Day 2 (Marine Drive, Himchari & Inani): Travel south along Marine Drive to Himchari and Inani Beach (~22 km from Kolatoli; ${fareHintEn}) and return by evening.`,
      );
    }
    sources.push({
      label: "Cox's Bazar Tier 0 Zone & Route Guide",
      source_id: "transport_routes/EXAMPLE_route_004",
      is_verified: false,
    });
    return { intent: "itinerary", cards, sources, toolCallsUsed, summaryLines };
  }

  // 4. Location / Nearby Essentials Intent -> places.json / nearby.json + Cox's Bazar key zones
  if (isLocationOrNearby) {
    toolCallsUsed.push("find_nearby");
    const places = await loadNearbyPlaces();

    let cat: string = "all";
    if (q.includes("hospital") || q.includes("হাসপাতাল")) cat = "hospital";
    else if (q.includes("pharmacy") || q.includes("ফার্মেসি") || q.includes("ওষুধ"))
      cat = "pharmacy";
    else if (q.includes("atm") || q.includes("এটিএম")) cat = "atm";
    else if (q.includes("police") || q.includes("পুলিশ")) cat = "police";
    else if (q.includes("mosque") || q.includes("মসজিদ")) cat = "mosque";

    if (cat !== "all") {
      const filtered = places.filter((p) => p.category === cat);
      for (const p of (filtered.length > 0 ? filtered : places).slice(0, 2)) {
        const pName = pickLocalized(p.name, lang);
        const pAddress = pickLocalized(p.address, lang);
        cards.push({
          type: "place",
          data: {
            place_id: p.place_id || p.id,
            name: pName,
            category: p.category,
            address: pAddress,
            phone: p.phone,
            lat: p.lat,
            lon: p.lon,
            is_verified: p.is_verified,
          },
        });
        sources.push({
          label: p.is_verified ? "Verified places data" : "Sample place data",
          source_id: `places/${p.place_id || p.id}`,
          is_verified: p.is_verified,
        });
        summaryLines.push(
          lang === "bn"
            ? `• ${pName} (${p.category}) — ঠিকানা: ${pAddress} (${p.lat.toFixed(4)}°N, ${p.lon.toFixed(4)}°E) | সময়: ${p.opening_hours}`
            : `• ${pName} (${p.category}) — Address: ${pAddress} (${p.lat.toFixed(4)}°N, ${p.lon.toFixed(4)}°E) | Hours: ${p.opening_hours}`,
        );
      }
      return { intent: "location_nearby", cards, sources, toolCallsUsed, summaryLines };
    }

    // General "location" or specific beach/zone location query
    const matchedZones =
      locs.length > 0
        ? COXS_BAZAR_KEY_ZONES.filter((z) => locs.includes(z.zone_id))
        : COXS_BAZAR_KEY_ZONES;

    for (const z of matchedZones) {
      const zName = pickLocalized(z.name, lang);
      const zDesc = pickLocalized(z.summary, lang);
      summaryLines.push(`• ${zName} [${z.coordinates}]: ${zDesc}`);
    }

    // Attach 1-2 matching nearby landmark cards from places.json
    const zoneFilteredPlaces =
      locs.length > 0
        ? places.filter((p) => locs.some((loc) => matchesLocationText(loc, p.address)))
        : places;
    for (const p of (zoneFilteredPlaces.length > 0 ? zoneFilteredPlaces : places).slice(0, 2)) {
      const pName = pickLocalized(p.name, lang);
      const pAddress = pickLocalized(p.address, lang);
      cards.push({
        type: "place",
        data: {
          place_id: p.place_id || p.id,
          name: pName,
          category: p.category,
          address: pAddress,
          phone: p.phone,
          lat: p.lat,
          lon: p.lon,
          is_verified: p.is_verified,
        },
      });
      sources.push({
        label: p.is_verified ? "Verified places data" : "Sample place data",
        source_id: `places/${p.place_id || p.id}`,
        is_verified: p.is_verified,
      });
    }

    return { intent: "location_nearby", cards, sources, toolCallsUsed, summaryLines };
  }

  // 5. Beach Flag & Safety / Tide Intent -> beach_status.json (1-2 relevant items)
  if (isBeachSafety) {
    toolCallsUsed.push("get_beach_status");
    const zones = await loadTier0Json<StaticBeachStatus>("beach_status.json");
    const matchedZones = area ? zones.filter((z) => z.zone_id === area) : zones;

    for (const z of matchedZones.length > 0 ? matchedZones : zones) {
      const zName = pickLocalized(z.zone_name, lang);
      const meaning = pickLocalized(FLAG_MEANINGS[z.flag_colour] ?? FLAG_MEANINGS.yellow, lang);
      const zNote = pickLocalized(z.note, lang);
      cards.push({
        type: "beach_status",
        data: {
          zone_id: z.zone_id,
          zone_name: zName,
          flag: z.flag_colour,
          flag_meaning: meaning,
          last_updated: z.last_updated,
        },
      });
      sources.push({
        label: "Beach safety status",
        source_id: `beach_status/${z.zone_id}`,
        is_verified: z.is_verified,
      });
      summaryLines.push(
        lang === "bn"
          ? `• ${zName}: ${z.flag_colour.toUpperCase()} পতাকা — ${meaning} (${zNote})`
          : `• ${zName}: ${z.flag_colour.toUpperCase()} Flag — ${meaning} (${zNote})`,
      );
    }

    if (q.includes("স্রোত") || q.includes("current") || q.includes("সাঁতার") || q.includes("swim")) {
      const safetyChunk = CURATED_KB_CHUNKS[0];
      if (safetyChunk) {
        summaryLines.push(`• ${pickLocalized(safetyChunk.text, lang)}`);
        sources.push({
          label: "Knowledge Base (beach_safety)",
          source_id: `kb_chunks/${safetyChunk.chunk_id}`,
          is_verified: safetyChunk.is_verified,
        });
      }
    }

    return { intent: "beach_safety", cards, sources, toolCallsUsed, summaryLines };
  }

  // 6. Food Intent -> only the single food_guide chunk
  if (isFood) {
    const foodChunk = CURATED_KB_CHUNKS.find((c) => c.category === "food_guide");
    if (foodChunk) {
      summaryLines.push(`• ${pickLocalized(foodChunk.text, lang)}`);
      sources.push({
        label: "Knowledge Base (food_guide)",
        source_id: `kb_chunks/${foodChunk.chunk_id}`,
        is_verified: foodChunk.is_verified,
      });
    }
    return { intent: "food", cards, sources, toolCallsUsed, summaryLines };
  }

  // 7. Emergency Directory Info Intent -> emergency.json (1-2 contacts)
  if (isEmergencyInfo) {
    const contacts = await loadTier0Json<StaticEmergencyContact>("emergency.json");
    for (const c of contacts.slice(0, 2)) {
      summaryLines.push(
        lang === "bn"
          ? `• ${pickLocalized(c.service, "bn")}: ${c.number} (${c.status})`
          : `• ${pickLocalized(c.service, "en")}: ${c.number} (${c.status})`,
      );
      sources.push({
        label: "Emergency contact directory",
        source_id: `emergency/${c.id}`,
        is_verified: false,
      });
    }
    return { intent: "emergency_info", cards, sources, toolCallsUsed, summaryLines };
  }

  // 8. Unmatched query -> NEVER dump all CURATED_KB_CHUNKS; ask user to clarify or configure API key
  return { intent: "clarify", cards: [], sources: [], toolCallsUsed: [], summaryLines: [] };
}

export async function runOfflineGroundedChat(
  userMessage: string,
  locale: Locale,
): Promise<OfflineChatResponse> {
  const lang = detectQueryLanguage(userMessage, locale);
  const statusNote =
    lang === "bn"
      ? "অফলাইন/লোকাল ডাটাবেস থেকে যাচাইকৃত তথ্য দেখানো হচ্ছে"
      : "Showing verified travel data from the offline/local Tier 0 database";

  // 1. Pre-LLM Safety Rules Check (D6, docs/ai-spec.md §4)
  const safetyMatch = evaluateOfflineSafetyRule(userMessage, lang, statusNote);
  if (safetyMatch) {
    return safetyMatch;
  }

  // 2. Strict Intent & Keyword Filtering (never dump all kb_chunks together)
  const bundle = await resolveOfflineIntentBundle(userMessage, lang);

  if (bundle.intent === "clarify" || bundle.summaryLines.length === 0) {
    const clarifyText =
      lang === "bn"
        ? "আপনি কি হোটেল, যাতায়াত ভাড়া, কাছাকাছি স্থান/লোকেশন, খাবার, নাকি সৈকত নিরাপত্তা সম্পর্কে জানতে চান? অনুগ্রহ করে একটু নির্দিষ্ট করে প্রশ্ন করুন, অথবা পূর্ণাঙ্গ এআই কথোপকথনের জন্য চ্যাট হেডারের ⚙️ সেটিংস থেকে আপনার Gemini API Key যুক্ত করুন।"
        : "Would you like to know about hotels, transport fares, locations/nearby places, local food, or beach safety in Cox's Bazar? Please clarify your question, or configure your Gemini API key via the ⚙️ settings icon in the chat header for full AI conversation.";

    return {
      answer_text: clarifyText,
      language: lang,
      cards: [],
      sources: [],
      severity: "info",
      tool_calls_used: [],
      fallback_used: true,
      safety_triggered: false,
      is_ai_resting: false,
      status_note: statusNote,
    };
  }

  const introByIntent: Record<Exclude<IntentCardsBundle["intent"], "clarify">, BilingualText> = {
    fare: {
      bn: "কক্সবাজারের লোকাল যাতায়াত ভাড়ার তথ্য নিচে দেওয়া হলো:",
      en: "Here are the relevant Cox's Bazar local transport fares from our database:",
    },
    hotel: {
      bn: "আপনার চাহিদা অনুযায়ী কক্সবাজারের হোটেল তালিকা নিচে দেওয়া হলো:",
      en: "Here are matching hotel suggestions in Cox's Bazar from our database:",
    },
    location_nearby: {
      bn: "কক্সবাজারের প্রধান লোকেশন ও কাছাকাছি স্থানের তথ্য নিচে দেওয়া হলো:",
      en: "Here are the relevant Cox's Bazar locations and nearby places from our database:",
    },
    beach_safety: {
      bn: "সমুদ্র সৈকতের বর্তমান পতাকা ও নিরাপত্তা তথ্য নিচে দেওয়া হলো:",
      en: "Here is the current Cox's Bazar beach flag and safety status:",
    },
    emergency_info: {
      bn: "কক্সবাজারের জরুরি যোগাযোগ নম্বরসমূহ নিচে দেওয়া হলো:",
      en: "Here are the emergency contact numbers for Cox's Bazar:",
    },
    food: {
      bn: "কক্সবাজারের স্থানীয় খাবার সংক্রান্ত পরামর্শ:",
      en: "Cox's Bazar local food & dining guidance:",
    },
    itinerary: {
      bn: "কক্সবাজার ভ্রমণের সংক্ষিপ্ত পরিকল্পনা (অফলাইন গাইড):",
      en: "Suggested Cox's Bazar travel plan (offline guide):",
    },
  };

  const intro = pickLocalized(introByIntent[bundle.intent], lang);

  return {
    answer_text: `${intro}\n\n${bundle.summaryLines.join("\n")}`,
    language: lang,
    cards: bundle.cards,
    sources: bundle.sources,
    severity: "info",
    tool_calls_used: bundle.toolCallsUsed,
    fallback_used: true,
    safety_triggered: false,
    is_ai_resting: false,
    status_note: statusNote,
  };
}
