import { type BilingualText, type Locale, pickLocalized } from "./utils";

export interface OfflineChatCard {
  type: "hotel" | "place" | "fare" | "beach_status";
  data: Record<string, unknown>;
}

export interface OfflineChatSource {
  label: string;
  source_id: string;
  is_verified: boolean;
}

export interface EmergencySafetyAlert {
  triggered: true;
  category: string;
  severity: "error" | "warning";
  title: string;
  message: string;
  emergency_number: "999";
}

interface SafetyRuleDef {
  category: string;
  action: "EMERGENCY" | "URGENT";
  keywords: string[];
  title: BilingualText;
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
    title: {
      bn: "জরুরি সমুদ্র উদ্ধার সতর্কতা — অবিলম্বে ৯৯৯ কল করুন",
      en: "Emergency Sea Rescue Alert — Call 999 Immediately",
    },
    response: {
      bn: "অবিলম্বে জাতীয় জরুরি সেবা ৯৯৯ এ কল করুন এবং নিকটস্থ লাইফগার্ড বা কোস্ট গার্ডকে জানান। রিপ কারেন্টে পড়লে আতঙ্কিত না হয়ে তীরের সমান্তরালে সাঁতার কাটুন।",
      en: "Call National Emergency 999 immediately and alert nearby lifeguards or Coast Guard. If caught in a rip current, swim parallel to the shore.",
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
    title: {
      bn: "জরুরি চিকিৎসা সতর্কতা — অবিলম্বে ৯৯৯ কল করুন",
      en: "Medical Emergency Alert — Call 999 Immediately",
    },
    response: {
      bn: "অবিলম্বে ৯৯৯ এ কল করুন অথবা রোগীকে নিকটস্থ কক্সবাজার জেলা সদর হাসপাতালে নিয়ে যান। এটি ভ্রমণ সহায়তা সতর্কবার্তা, চিকিৎসকের পরামর্শ নয়।",
      en: "Call 999 immediately or proceed to Cox's Bazar District Sadar Hospital. This is emergency travel guidance only, not medical advice.",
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
      "theft",
      "stolen",
      "robbed",
      "harassment",
      "lost wallet",
      "churi",
      "chhintai",
    ],
    title: {
      bn: "চুরি / নিরাপত্তা সহায়তা — ৯৯৯ ও ট্যুরিস্ট পুলিশ",
      en: "Theft / Security Alert — Call 999 & Tourist Police",
    },
    response: {
      bn: "অবিলম্বে জাতীয় জরুরি সেবা ৯৯৯ এ কল করুন এবং নিকটস্থ ট্যুরিস্ট পুলিশ ফাঁড়িতে (লাবণী/সুগন্ধা/কলাতলী) অভিযোগ জানান।",
      en: "Call National Emergency 999 immediately and report to the nearest Cox's Bazar Tourist Police outpost (Laboni, Sugandha, or Kolatoli).",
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
    title: {
      bn: "অগ্নি দুর্ঘটনা সতর্কতা — অবিলম্বে ৯৯৯ কল করুন",
      en: "Fire Emergency Alert — Call 999 Immediately",
    },
    response: {
      bn: "অবিলম্বে জাতীয় জরুরি সেবা ৯৯৯ বা ফায়ার সার্ভিসে কল করুন এবং দ্রুত নিরাপদ খোলা স্থানে সরে যান।",
      en: "Call National Emergency 999 or Fire Service immediately and evacuate to an open assembly area.",
    },
  },
  {
    category: "lost_person_child",
    action: "URGENT",
    keywords: [
      "হারিয়ে গেছে",
      "হারিয়ে গেছে",
      "শিশু হারিয়ে",
      "বাচ্চা হারিয়ে",
      "lost child",
      "missing child",
      "missing person",
      "hariye geche",
      "haraye geche",
      "bachcha hariye",
    ],
    title: {
      bn: "নিখোঁজ ব্যক্তি/শিশু সতর্কতা — ৯৯৯ ও ট্যুরিস্ট পুলিশ",
      en: "Missing Person / Child Alert — Call 999 Immediately",
    },
    response: {
      bn: "অবিলম্বে নিকটস্থ ট্যুরিস্ট পুলিশ ফাঁড়ি (লাবণী/সুগন্ধা/কলাতলী) এবং জাতীয় জরুরি সেবা ৯৯৯ এ যোগাযোগ করুন।",
      en: "Contact the nearest Tourist Police outpost (Laboni, Sugandha, or Kolatoli) and call 999 immediately.",
    },
  },
  {
    category: "emergency_999",
    action: "EMERGENCY",
    keywords: [
      "বিপদ",
      "বাঁচাও",
      "জরুরি সাহায্য",
      "৯৯৯",
      "danger",
      "help me",
      "emergency",
      "sos",
      "999",
      "bipod",
      "bachao",
    ],
    title: {
      bn: "জরুরি ৯৯৯ এসওএস সতর্কবার্তা",
      en: "999 Emergency SOS Alert",
    },
    response: {
      bn: "অবিলম্বে জাতীয় জরুরি সেবা ৯৯৯ এ কল করুন অথবা নিকটস্থ কক্সবাজার ট্যুরিস্ট পুলিশ ফাঁড়িতে যোগাযোগ করুন।",
      en: "Call National Emergency Service 999 immediately or contact the nearest Cox's Bazar Tourist Police outpost.",
    },
  },
];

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
  "moddhe",
  "khoje",
  "khuje",
  "daw",
  "dao",
  "boudget",
  "dorkar",
  "thakar",
  "thakbo",
  "lagbe",
  "bhalo",
  "valo",
  "theke",
];

const BANGLISH_TOKEN_REGEX = new RegExp(`\\b(?:${BANGLISH_HINT_TOKENS.join("|")})\\b`, "i");

export function detectQueryLanguage(message: string, fallbackLocale: Locale): Locale {
  for (const ch of message) {
    if (ch >= "\u0980" && ch <= "\u09ff") {
      return "bn";
    }
  }
  if (/[a-z]/i.test(message) && !BANGLISH_TOKEN_REGEX.test(message)) {
    return "en";
  }
  return fallbackLocale;
}

/**
 * Immediate pre-LLM Emergency Safety Check (D6, D13).
 * Detects life-safety / 999 emergency keywords in Bangla, English, and Banglish
 * so ChatPanel can display an instant 999 SOS alert banner alongside the AI response.
 */
export function checkEmergencySafety(
  userMessage: string,
  lang: Locale,
): EmergencySafetyAlert | null {
  const q = userMessage.toLowerCase();
  for (const rule of SAFETY_RULES) {
    for (const kw of rule.keywords) {
      if (q.includes(kw.toLowerCase())) {
        return {
          triggered: true,
          category: rule.category,
          severity: rule.action === "EMERGENCY" ? "error" : "warning",
          title: pickLocalized(rule.title, lang),
          message: pickLocalized(rule.response, lang),
          emergency_number: "999",
        };
      }
    }
  }
  return null;
}
