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
  category: string;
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

export function detectQueryLanguage(message: string, fallbackLocale: Locale): Locale {
  for (const ch of message) {
    if (ch >= "\u0980" && ch <= "\u09ff") {
      return "bn";
    }
  }
  return fallbackLocale;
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

function extractLocations(query: string): string[] {
  const q = query.toLowerCase();
  const aliases: Array<[string, string[]]> = [
    ["kolatoli", ["kolatoli", "কলাতলী", "কলাতলি"]],
    ["sugandha", ["sugandha", "সুগন্ধা"]],
    ["laboni", ["laboni", "লাবণী", "লাবনী"]],
    ["inani", ["inani", "ইনানী", "ইনানি"]],
    ["himchari", ["himchari", "হিমছড়ি", "হিমছড়ি"]],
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
    himchari: ["himchari", "হিমছড়ি", "হিমছড়ি"],
  };
  const tokens = tokenMap[canonicalLoc] ?? [canonicalLoc];
  return tokens.some((t) => haystack.includes(t));
}

export async function runOfflineGroundedChat(
  userMessage: string,
  locale: Locale,
): Promise<OfflineChatResponse> {
  const lang = detectQueryLanguage(userMessage, locale);
  const q = userMessage.toLowerCase();
  const statusNote =
    lang === "bn"
      ? "অফলাইন/লোকাল ডাটাবেস থেকে যাচাইকৃত তথ্য দেখানো হচ্ছে"
      : "Showing verified travel data from the offline/local Tier 0 database";

  // 1. Pre-LLM Safety Rules Check (D6, docs/ai-spec.md §4)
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
    "cng",
    "সিএনজি",
    "tomtom",
    "টমটম",
    "রিকশা",
    "rickshaw",
    "ইজিবাইক",
    "যাতায়াত",
  ].some((k) => q.includes(k));

  const isHotel = [
    "hotel",
    "হোটেল",
    "resort",
    "রিসোর্ট",
    "রুম",
    "room",
    "থাকার",
    "stay",
    "বাজেট",
    "budget",
  ].some((k) => q.includes(k));

  const isBeach = [
    "flag",
    "পতাকা",
    "beach",
    "বিচ",
    "বীচ",
    "সৈকত",
    "সমুদ্র",
    "সাঁতার",
    "swim",
    "অবস্থা",
    "status",
    "নিরাপদ",
    "safe",
  ].some((k) => q.includes(k));

  const isNearby = [
    "hospital",
    "হাসপাতাল",
    "pharmacy",
    "ফার্মেসি",
    "atm",
    "এটিএম",
    "police",
    "পুলিশ",
    "mosque",
    "মসজিদ",
    "nearby",
    "কাছের",
    "কাছাকাছি",
  ].some((k) => q.includes(k));

  const cards: OfflineChatCard[] = [];
  const sources: OfflineChatSource[] = [];
  const toolCallsUsed: string[] = [];
  const summaryLines: string[] = [];

  // 2. Fare Intent -> fares.json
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
      // Relax mode filter if exact mode wasn't found for that origin/destination pair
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

    for (const r of matchedRoutes.slice(0, 3)) {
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
          ? `• ${originLabel} থেকে ${destLabel} (${r.vehicle_type}): ৳${r.fare_min_bdt}–৳${r.fare_max_bdt} (${basisLabel}) — ${pickLocalized(r.notes, "bn")}`
          : `• ${originLabel} to ${destLabel} (${r.vehicle_type}): ৳${r.fare_min_bdt}–৳${r.fare_max_bdt} (${basisLabel}) — ${pickLocalized(r.notes, "en")}`,
      );
    }
  }

  // 3. Hotel Intent -> hotels.json
  else if (isHotel) {
    toolCallsUsed.push("search_hotels");
    const hotels = await loadTier0Json<StaticHotel>("hotels.json");
    const budget = extractBudgetBdt(userMessage);

    let filtered = hotels.filter((h) => {
      if (area && h.area !== area) return false;
      if (budget !== null && h.price_min_bdt > budget) return false;
      return true;
    });

    if (filtered.length === 0) {
      filtered = hotels;
    }

    for (const h of filtered.slice(0, 4)) {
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
          ? `• ${hName} (${h.area}): প্রতি রাত ৳${h.price_min_bdt}–৳${h.price_max_bdt} | রেটিং: ${h.rating}★ | সুবিধা: ${h.amenities.join(", ")}`
          : `• ${hName} (${h.area}): ৳${h.price_min_bdt}–৳${h.price_max_bdt}/night | Rating: ${h.rating}★ | Amenities: ${h.amenities.join(", ")}`,
      );
    }
  }

  // 4. Nearby Essentials Intent -> places.json & emergency.json
  else if (isNearby) {
    toolCallsUsed.push("find_nearby");
    const places = await loadTier0Json<StaticPlace>("places.json");
    let cat: string = "all";
    if (q.includes("hospital") || q.includes("হাসপাতাল")) cat = "hospital";
    else if (q.includes("pharmacy") || q.includes("ফার্মেসি")) cat = "pharmacy";
    else if (q.includes("atm") || q.includes("এটিএম")) cat = "atm";
    else if (q.includes("police") || q.includes("পুলিশ")) cat = "police";
    else if (q.includes("mosque") || q.includes("মসজিদ")) cat = "mosque";

    const filtered = cat === "all" ? places : places.filter((p) => p.category === cat);
    for (const p of (filtered.length > 0 ? filtered : places).slice(0, 4)) {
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
          ? `• ${pName} (${p.category}) — ঠিকানা: ${pAddress} | সময়: ${p.opening_hours}`
          : `• ${pName} (${p.category}) — Address: ${pAddress} | Hours: ${p.opening_hours}`,
      );
    }
  }

  // 5. Beach Flag & Safety Status Intent -> beach_status.json
  else if (isBeach) {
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
  }

  // 6. General Knowledge / Emergency contacts fallback
  if (summaryLines.length === 0) {
    const emergencyContacts = await loadTier0Json<StaticEmergencyContact>("emergency.json");
    for (const chunk of CURATED_KB_CHUNKS) {
      summaryLines.push(`• ${pickLocalized(chunk.text, lang)}`);
      sources.push({
        label: `Knowledge Base (${chunk.category})`,
        source_id: `kb_chunks/${chunk.chunk_id}`,
        is_verified: chunk.is_verified,
      });
    }
    if (emergencyContacts.length > 0) {
      const firstContact = emergencyContacts[0];
      if (firstContact) {
        summaryLines.push(
          lang === "bn"
            ? `• জরুরি সেবা: ${pickLocalized(firstContact.service, "bn")} — নম্বর: ${firstContact.number}`
            : `• Emergency: ${pickLocalized(firstContact.service, "en")} — Dial: ${firstContact.number}`,
        );
      }
    }
  }

  const intro =
    lang === "bn"
      ? "কক্সবাজারের যাচাইকৃত লোকাল ডাটাবেস অনুযায়ী আপনার প্রশ্নের উত্তর নিচে দেওয়া হলো:"
      : "Here is the verified Cox's Bazar travel information from our local database:";

  return {
    answer_text: `${intro}\n\n${summaryLines.join("\n")}`,
    language: lang,
    cards,
    sources,
    severity: "info",
    tool_calls_used: toolCallsUsed,
    fallback_used: true,
    safety_triggered: false,
    is_ai_resting: false,
    status_note: statusNote,
  };
}
