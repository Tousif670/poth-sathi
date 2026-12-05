import type { HotelArea, HotelCategory, StaticHotel } from "./staticData";
import { type BilingualText, type Locale, fromBengaliDigits, pickLocalized } from "./utils";

export interface HotelAreaOption {
  id: HotelArea;
  en: string;
  bn: string;
}

export const HOTEL_AREA_OPTIONS: HotelAreaOption[] = [
  { id: "kolatoli", en: "Kolatoli", bn: "কলাতলী" },
  { id: "sugandha", en: "Sugandha Beach", bn: "সুগন্ধা বিচ" },
  { id: "laboni", en: "Laboni Beach", bn: "লাবণী বিচ" },
  { id: "marine_drive", en: "Marine Drive Road", bn: "মেরিন ড্রাইভ রোড" },
  { id: "inani", en: "Inani Beach", bn: "ইনানী বিচ" },
  { id: "himchari", en: "Himchari", bn: "হিমছড়ি" },
  { id: "kolatoli_town", en: "Kolatoli Road (Town)", bn: "কলাতলী রোড (শহর)" },
  { id: "dolphin_mor", en: "Dolphin Mor", bn: "ডলফিন মোড়" },
  { id: "jhilongja", en: "Jhilongja", bn: "ঝিলংজা" },
  { id: "teknaf_road", en: "Teknaf Road", bn: "টেকনাফ রোড" },
  { id: "ukhia", en: "Ukhia", bn: "উখিয়া" },
];

const AREA_LABEL_MAP: Record<string, BilingualText> = Object.fromEntries(
  HOTEL_AREA_OPTIONS.map((opt) => [opt.id, { bn: opt.bn, en: opt.en }]),
);

export const HOTEL_CATEGORY_OPTIONS: Array<{ id: HotelCategory; en: string; bn: string }> = [
  { id: "Budget", en: "Budget", bn: "বাজেট" },
  { id: "2-Star", en: "2-Star", bn: "২-স্টার" },
  { id: "3-Star", en: "3-Star", bn: "৩-স্টার" },
  { id: "4-Star", en: "4-Star", bn: "৪-স্টার" },
  { id: "5-Star", en: "5-Star", bn: "৫-স্টার" },
];

const CATEGORY_LABEL_MAP: Record<string, BilingualText> = Object.fromEntries(
  HOTEL_CATEGORY_OPTIONS.map((opt) => [opt.id, { bn: opt.bn, en: opt.en }]),
);

export const KEY_FILTER_AMENITIES: Array<{ id: string; bn: string; en: string }> = [
  { id: "wifi", bn: "ওয়াইফাই (WiFi)", en: "WiFi" },
  { id: "ac", bn: "এসি (AC)", en: "AC" },
  { id: "sea_view", bn: "সি-ভিউ (Sea View)", en: "Sea View" },
  { id: "swimming_pool", bn: "সুইমিং পুল", en: "Swimming Pool" },
  { id: "breakfast_included", bn: "সকালের নাস্তা", en: "Breakfast Included" },
  { id: "parking", bn: "পার্কিং", en: "Parking" },
];

export const AMENITY_LABELS: Record<string, BilingualText> = {
  wifi: { bn: "ওয়াইফাই", en: "WiFi" },
  ac: { bn: "এসি", en: "AC" },
  breakfast_included: { bn: "সকালের নাস্তা", en: "Breakfast" },
  swimming_pool: { bn: "সুইমিং পুল", en: "Swimming Pool" },
  sea_view: { bn: "সি-ভিউ", en: "Sea View" },
  restaurant: { bn: "রেস্তোরাঁ", en: "Restaurant" },
  parking: { bn: "পার্কিং", en: "Parking" },
  gym: { bn: "জিম", en: "Gym" },
  spa: { bn: "স্পা", en: "Spa" },
  airport_pickup: { bn: "এয়ারপোর্ট পিকআপ", en: "Airport Pickup" },
  lift: { bn: "লিফট", en: "Lift" },
  generator_backup: { bn: "জেনারেটর ব্যাকআপ", en: "Generator Backup" },
  private_beach_access: { bn: "প্রাইভেট বিচ অ্যাক্সেস", en: "Private Beach" },
};

const AMENITY_ALIAS_MAP: Record<string, string> = {
  pool: "swimming_pool",
  "swimming pool": "swimming_pool",
  breakfast: "breakfast_included",
  "breakfast included": "breakfast_included",
  seaview: "sea_view",
  "sea view": "sea_view",
  elevator: "lift",
  generator: "generator_backup",
  "generator backup": "generator_backup",
  "airport pickup": "airport_pickup",
  "private beach": "private_beach_access",
  "private beach access": "private_beach_access",
};

export function normalizeAmenity(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/-/g, "_");
  return AMENITY_ALIAS_MAP[cleaned] ?? cleaned.replace(/\s+/g, "_");
}

export function getAreaLabel(
  area: string,
  locale: Locale,
  fallbackLabel?: BilingualText | null,
): string {
  if (fallbackLabel) {
    return pickLocalized(fallbackLabel, locale);
  }
  const mapped = AREA_LABEL_MAP[area];
  return mapped ? pickLocalized(mapped, locale) : area;
}

export function getCategoryLabel(category: string | undefined | null, locale: Locale): string {
  if (!category) return "";
  const mapped = CATEGORY_LABEL_MAP[category];
  return mapped ? pickLocalized(mapped, locale) : category;
}

export function getAmenityLabel(amenity: string, locale: Locale): string {
  const normalized = normalizeAmenity(amenity);
  const mapped = AMENITY_LABELS[normalized];
  if (mapped) {
    return pickLocalized(mapped, locale);
  }
  return amenity.replace(/_/g, " ");
}

export type HotelSortOption = "recommended" | "price_asc" | "rating" | "beach_dist";

export interface HotelFilterState {
  search: string;
  area: "" | HotelArea;
  category: "" | HotelCategory;
  maxPriceBdt: number;
  minRating: number;
  amenities: string[];
  sort: HotelSortOption;
}

export const DEFAULT_HOTEL_FILTERS: HotelFilterState = {
  search: "",
  area: "",
  category: "",
  maxPriceBdt: 50000,
  minRating: 0,
  amenities: [],
  sort: "recommended",
};

export function computeHotelMatchScore(hotel: StaticHotel, filters: HotelFilterState): number {
  const budgetScore =
    filters.maxPriceBdt <= 0
      ? 1.0
      : hotel.price_min_bdt <= filters.maxPriceBdt
        ? 1.0 - ((filters.maxPriceBdt - hotel.price_min_bdt) / filters.maxPriceBdt) * 0.35
        : 0.0;
  const areaScore = !filters.area || hotel.area === filters.area ? 1.0 : 0.0;
  const normalizedHotelAmenities = new Set(hotel.amenities.map(normalizeAmenity));
  const amenityScore =
    filters.amenities.length === 0
      ? 1.0
      : filters.amenities.filter((a) => normalizedHotelAmenities.has(normalizeAmenity(a))).length /
        filters.amenities.length;
  const ratingScore = hotel.rating > 0 ? Math.min(hotel.rating / 5.0, 1.0) : 0.5;
  const distScore =
    hotel.distance_to_beach_km !== undefined && hotel.distance_to_beach_km !== null
      ? Math.max(0, 1 - Math.min(hotel.distance_to_beach_km, 15) / 15) * 0.1
      : 0.05;

  return Number(
    (
      budgetScore * 0.25 +
      areaScore * 0.25 +
      amenityScore * 0.25 +
      ratingScore * 0.15 +
      distScore
    ).toFixed(3),
  );
}

export function filterAndSortHotels(
  hotels: StaticHotel[],
  filters: HotelFilterState,
): StaticHotel[] {
  const q = filters.search.trim().toLowerCase();
  const reqAmenities = filters.amenities.map(normalizeAmenity);

  const filtered = hotels.filter((hotel) => {
    if (filters.area && hotel.area !== filters.area) {
      return false;
    }
    if (filters.category && (hotel.category ?? "") !== filters.category) {
      return false;
    }
    if (filters.maxPriceBdt > 0 && hotel.price_min_bdt > filters.maxPriceBdt) {
      return false;
    }
    if (filters.minRating > 0 && hotel.rating < filters.minRating) {
      return false;
    }
    if (reqAmenities.length > 0) {
      const hotelAmenities = new Set(hotel.amenities.map(normalizeAmenity));
      if (!reqAmenities.every((req) => hotelAmenities.has(req))) {
        return false;
      }
    }
    if (q) {
      const haystack = [
        hotel.name.en,
        hotel.name.bn,
        hotel.area_en ?? "",
        hotel.area_bn ?? "",
        hotel.category ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) {
        return false;
      }
    }
    return true;
  });

  const scored = filtered.map((hotel) => ({
    ...hotel,
    match_score: computeHotelMatchScore(hotel, filters),
  }));

  return scored.sort((a, b) => {
    if (filters.sort === "price_asc") {
      if (a.price_min_bdt !== b.price_min_bdt) {
        return a.price_min_bdt - b.price_min_bdt;
      }
      return b.rating - a.rating;
    }
    if (filters.sort === "rating") {
      if (b.rating !== a.rating) {
        return b.rating - a.rating;
      }
      return (b.review_count ?? 0) - (a.review_count ?? 0);
    }
    if (filters.sort === "beach_dist") {
      const distA = a.distance_to_beach_km ?? 9999;
      const distB = b.distance_to_beach_km ?? 9999;
      if (distA !== distB) {
        return distA - distB;
      }
      return b.rating - a.rating;
    }
    const diff = (b.match_score ?? 0) - (a.match_score ?? 0);
    if (Math.abs(diff) > 0.005) {
      return diff;
    }
    return b.rating - a.rating;
  });
}

// ---------------------------------------------------------------------------
// Query-Aware Hotel RAG Engine for Gemini Chatbot (400-Hotel Dataset)
// ---------------------------------------------------------------------------

export interface HotelQueryConstraints {
  areas: HotelArea[];
  minPriceBdt?: number;
  maxPriceBdt?: number;
  budgetTier?: "budget" | "mid" | "luxury";
  category?: HotelCategory;
  amenities: string[];
  beachfrontPreferred: boolean;
  travelerType?: "family" | "couple";
}

export interface RetrievedHotelMatch {
  hotel_id: string;
  name_en: string;
  name_bn: string;
  category: string;
  area: HotelArea;
  area_en: string;
  area_bn: string;
  price_min_bdt: number;
  price_max_bdt: number;
  distance_to_beach_km: number | null;
  rating: number;
  review_count: number;
  amenities: string[];
  is_indicative: boolean;
  relevance_score: number;
}

export interface HotelRetrievalResult {
  isHotelQuery: boolean;
  constraints: HotelQueryConstraints;
  totalMatchingPool: number;
  topHotels: RetrievedHotelMatch[];
}

const HOTEL_INTENT_KEYWORDS = [
  "hotel",
  "hotels",
  "hotell",
  "resort",
  "resorts",
  "resot",
  "motel",
  "inn",
  "lodge",
  "guest house",
  "guesthouse",
  "room",
  "rooms",
  "stay",
  "staying",
  "accommodation",
  "book",
  "booking",
  "check in",
  "হোটেল",
  "রিসোর্ট",
  "মোটেল",
  "রুম",
  "থাকার",
  "থাকতে",
  "থাকব",
  "থাকার জায়গা",
  "থাকার জায়গা",
  "গেস্ট হাউস",
  "বুকিং",
  "thakar",
  "thakte",
  "thakbo",
  "thakar jayga",
  "thakar jaiga",
];

const AREA_ALIASES: Array<{ area: HotelArea; patterns: string[] }> = [
  // Match Kolatoli Road (Town) before general Kolatoli
  {
    area: "kolatoli_town",
    patterns: ["kolatoli road", "kolatoli town", "কলাতলী রোড", "কলাতলি রোড"],
  },
  { area: "kolatoli", patterns: ["kolatoli", "kalatoli", "kolatuli", "kalatuli", "কলাতলী", "কলাতলি"] },
  { area: "sugandha", patterns: ["sugandha", "sugondha", "suganda", "সুগন্ধা"] },
  { area: "laboni", patterns: ["laboni", "labony", "লাবণী", "লাবনী"] },
  {
    area: "marine_drive",
    patterns: [
      "marine drive",
      "marin drive",
      "marine-drive",
      "marin-drive",
      "marinedrive",
      "marindrive",
      "মেরিন ড্রাইভ",
    ],
  },
  { area: "inani", patterns: ["inani", "inanee", "ইনানী", "ইনানি"] },
  { area: "himchari", patterns: ["himchari", "himchori", "হিমছড়ি", "হিমছড়ি"] },
  { area: "dolphin_mor", patterns: ["dolphin mor", "dolphin more", "ডলফিন মোড়", "ডলফিন মোড়"] },
  { area: "jhilongja", patterns: ["jhilongja", "ঝিলংজা", "ঝিলংঝা"] },
  { area: "teknaf_road", patterns: ["teknaf", "টেকনাফ"] },
  { area: "ukhia", patterns: ["ukhia", "উখিয়া", "উখিয়া"] },
];

const AMENITY_QUERY_ALIASES: Array<{ slug: string; patterns: string[] }> = [
  { slug: "sea_view", patterns: ["sea view", "seaview", "ocean view", "সি ভিউ", "সি-ভিউ", "সমুদ্র দর্শন"] },
  { slug: "swimming_pool", patterns: ["swimming pool", "pool", "সুইমিং পুল", "পুল"] },
  { slug: "breakfast_included", patterns: ["breakfast", "নাস্তা", "ব্রেকফাস্ট"] },
  { slug: "wifi", patterns: ["wifi", "wi-fi", "internet", "ওয়াইফাই", "ওয়াইফাই"] },
  { slug: "ac", patterns: [" ac ", "air condition", "air-condition", "এসি"] },
  { slug: "parking", patterns: ["parking", "পার্কিং", "গাড়ি রাখা"] },
  { slug: "restaurant", patterns: ["restaurant", "dining", "রেস্তোরাঁ", "রেস্টুরেন্ট", "খাবার"] },
  { slug: "gym", patterns: ["gym", "fitness", "জিম"] },
  { slug: "spa", patterns: ["spa", "স্পা"] },
  { slug: "airport_pickup", patterns: ["airport", "pickup", "এয়ারপোর্ট", "পিকআপ"] },
  { slug: "lift", patterns: ["lift", "elevator", "লিফট"] },
  { slug: "generator_backup", patterns: ["generator", "power backup", "জেনারেটর"] },
  { slug: "private_beach_access", patterns: ["private beach", "প্রাইভেট বিচ"] },
];

function parseBudgetNumber(rawNum: string, hasKOrThousand: boolean): number {
  const num = Number(rawNum.replace(/,/g, ""));
  if (!Number.isFinite(num) || num <= 0) return 0;
  return hasKOrThousand && num < 500 ? Math.round(num * 1000) : Math.round(num);
}

export function extractHotelQueryConstraints(message: string): HotelQueryConstraints {
  const normalizedDigits = fromBengaliDigits(message);
  const lower = ` ${normalizedDigits.toLowerCase()} `;

  // 1. Extract areas
  const areas: HotelArea[] = [];
  let matchedTownRange = false;
  for (const entry of AREA_ALIASES) {
    if (entry.patterns.some((pat) => lower.includes(pat))) {
      if (entry.area === "kolatoli_town") {
        matchedTownRange = true;
      }
      if (entry.area === "kolatoli" && matchedTownRange) {
        continue;
      }
      areas.push(entry.area);
    }
  }

  // 2. Extract star category
  let category: HotelCategory | undefined;
  if (/(5[\s-]*star|৫[\s-]*স্টার|five\s+star)/i.test(lower)) category = "5-Star";
  else if (/(4[\s-]*star|৪[\s-]*স্টার|four\s+star)/i.test(lower)) category = "4-Star";
  else if (/(3[\s-]*star|৩[\s-]*স্টার|three\s+star)/i.test(lower)) category = "3-Star";
  else if (/(2[\s-]*star|২[\s-]*স্টার|two\s+star)/i.test(lower)) category = "2-Star";

  // 3. Extract budget numbers (ranges or upper bounds)
  let minPriceBdt: number | undefined;
  let maxPriceBdt: number | undefined;

  const rangeMatch = lower.match(
    /(\d+(?:\.\d+)?)\s*(k|thousand|হাজার)?\s*(?:-|to|–|থেকে)\s*(\d+(?:\.\d+)?)\s*(k|thousand|হাজার)?/i,
  );
  if (rangeMatch) {
    const v1 = parseBudgetNumber(rangeMatch[1], Boolean(rangeMatch[2]));
    const v2 = parseBudgetNumber(rangeMatch[3], Boolean(rangeMatch[4]));
    if (v1 >= 500 && v2 >= 500) {
      minPriceBdt = Math.min(v1, v2);
      maxPriceBdt = Math.max(v1, v2);
    }
  }

  if (maxPriceBdt === undefined) {
    const upperMatches = [
      ...lower.matchAll(
        /(?:under|below|within|max|upto|up to|budget|around|<|<=)?\s*(\d+(?:\.\d+)?)\s*(k|thousand|হাজার|কে)?\s*(?:bdt|tk|taka|টাকা|টাকার মধ্যে|এর নিচে|এর মধ্যে|মধ্যে|নিচে)?/gi,
      ),
    ];
    const candidates: number[] = [];
    for (const m of upperMatches) {
      const val = parseBudgetNumber(m[1], Boolean(m[2]));
      // Ignore small numbers like "2 days", "3 star", "4 star", "5 star" unless explicitly marked with k/hajar/taka/bdt
      const hasCurrencyUnit = Boolean(m[2]) || /(bdt|tk|taka|টাকা|মধ্যে|নিচে|under|below|within|budget)/i.test(m[0]);
      if (val >= 500 && val <= 150000 && (hasCurrencyUnit || val >= 800)) {
        candidates.push(val);
      }
    }
    if (candidates.length > 0) {
      maxPriceBdt = Math.max(...candidates);
    }
  }

  // Qualitative budget tiers
  let budgetTier: "budget" | "mid" | "luxury" | undefined;
  if (
    /(luxury|luxurious|premium|5[\s-]*star|৫[\s-]*স্টার|বিলাসবহুল|প্রিমিয়াম)/i.test(lower)
  ) {
    budgetTier = "luxury";
  } else if (
    /(cheap|cheapest|budget|boudget|budjet|bajet|bajat|low[\s-]*cost|affordable|economical|kom\s*dam|kom\s*budget|kom\s*boudget|sosta|shosta|কম দাম|কম বাজেট|সস্তা|বাজেট)/i.test(
      lower,
    )
  ) {
    budgetTier = "budget";
    if (!category && maxPriceBdt === undefined) {
      maxPriceBdt = 2500;
    }
  } else if (/(mid[\s-]*range|moderate|মাঝারি)/i.test(lower)) {
    budgetTier = "mid";
    if (maxPriceBdt === undefined) {
      maxPriceBdt = 6000;
    }
  }

  // 4. Extract amenities
  const amenities: string[] = [];
  for (const item of AMENITY_QUERY_ALIASES) {
    if (item.patterns.some((pat) => lower.includes(pat))) {
      amenities.push(item.slug);
    }
  }
  // Handle "ac" at start/end/punctuation cleanly
  if (!amenities.includes("ac") && /(?:^|[\s,/])ac(?:$|[\s,/?!।])/i.test(lower)) {
    amenities.push("ac");
  }

  // 5. Beachfront & traveler type preferences
  const beachfrontPreferred =
    /(beachfront|beach[\s-]*front|near beach|close to beach|beside beach|walking distance|সৈকতের কাছে|সমুদ্রের কাছে|বিচের পাশে|সৈকত সংলগ্ন)/i.test(
      lower,
    );

  let travelerType: "family" | "couple" | undefined;
  if (/(family|kids|children|পরিবার|ফ্যামিলি)/i.test(lower)) {
    travelerType = "family";
  } else if (/(couple|honeymoon|romantic|কাপল|হানিমুন|দম্পতি)/i.test(lower)) {
    travelerType = "couple";
  }

  return {
    areas,
    minPriceBdt,
    maxPriceBdt,
    budgetTier,
    category,
    amenities,
    beachfrontPreferred,
    travelerType,
  };
}

export function hasHotelIntent(
  message: string,
  history: Array<{ role: string; content: string }> = [],
): boolean {
  const lower = message.toLowerCase();
  // Exclude pure transport/fare questions that happen to mention a hotel area
  const isPureFare =
    /(fare|ভাড়া|ভাড়া|bhara|vara|cng|tomtom|টমটম|সিএনজি|rickshaw|রিকশা)/i.test(lower) &&
    !HOTEL_INTENT_KEYWORDS.some((kw) => lower.includes(kw));
  if (isPureFare) return false;

  if (HOTEL_INTENT_KEYWORDS.some((kw) => lower.includes(kw))) {
    return true;
  }

  // Check if user is refining a previous hotel turn (e.g. "under 3000 with pool in Inani")
  const prevUserTurn = [...history].reverse().find((h) => h.role === "user");
  if (prevUserTurn && HOTEL_INTENT_KEYWORDS.some((kw) => prevUserTurn.content.toLowerCase().includes(kw))) {
    const c = extractHotelQueryConstraints(message);
    if (
      c.areas.length > 0 ||
      c.maxPriceBdt !== undefined ||
      c.amenities.length > 0 ||
      c.category !== undefined ||
      c.budgetTier !== undefined
    ) {
      return true;
    }
  }

  return false;
}

export function retrieveMatchingHotels(
  hotels: StaticHotel[],
  message: string,
  history: Array<{ role: string; content: string }> = [],
  limit = 5,
): HotelRetrievalResult {
  const isHotelQuery = hasHotelIntent(message, history);
  const constraints = extractHotelQueryConstraints(message);

  if (!isHotelQuery || hotels.length === 0) {
    return {
      isHotelQuery,
      constraints,
      totalMatchingPool: 0,
      topHotels: [],
    };
  }

  // Inherit area from immediate previous user message if current refinement omitted area
  const prevUserTurn = [...history].reverse().find((h) => h.role === "user");
  if (constraints.areas.length === 0 && prevUserTurn) {
    const prevConstraints = extractHotelQueryConstraints(prevUserTurn.content);
    if (prevConstraints.areas.length > 0) {
      constraints.areas = prevConstraints.areas;
    }
  }

  // Build candidate pool using progressive constraint relaxation so exact matches always lead
  const matchesBudget = (h: StaticHotel) => {
    if (constraints.maxPriceBdt !== undefined && h.price_min_bdt > constraints.maxPriceBdt) {
      return false;
    }
    if (constraints.minPriceBdt !== undefined && h.price_max_bdt < constraints.minPriceBdt) {
      return false;
    }
    return true;
  };
  const matchesArea = (h: StaticHotel) =>
    constraints.areas.length === 0 || constraints.areas.includes(h.area);
  const matchesCategory = (h: StaticHotel) =>
    !constraints.category || h.category === constraints.category;
  const matchesAllAmenities = (h: StaticHotel) => {
    if (constraints.amenities.length === 0) return true;
    const set = new Set(h.amenities.map(normalizeAmenity));
    return constraints.amenities.every((a) => set.has(a));
  };

  let pool = hotels.filter(
    (h) => matchesArea(h) && matchesBudget(h) && matchesCategory(h) && matchesAllAmenities(h),
  );
  if (pool.length < limit) {
    // Relax strict all-amenities requirement while keeping area & budget
    const relaxedAmenities = hotels.filter(
      (h) => matchesArea(h) && matchesBudget(h) && matchesCategory(h),
    );
    if (relaxedAmenities.length > pool.length) {
      pool = relaxedAmenities;
    }
  }
  if (pool.length < limit && constraints.category) {
    const relaxedCategory = hotels.filter((h) => matchesArea(h) && matchesBudget(h));
    if (relaxedCategory.length > pool.length) {
      pool = relaxedCategory;
    }
  }
  if (pool.length === 0) {
    const areaOnly = hotels.filter(matchesArea);
    const budgetOnly = hotels.filter(matchesBudget);
    pool = areaOnly.length > 0 ? areaOnly : budgetOnly.length > 0 ? budgetOnly : hotels;
  }

  // Score candidates
  const scored: RetrievedHotelMatch[] = pool.map((h) => {
    // 1. Budget fit (0.35)
    let budgetScore = 0.7;
    if (constraints.maxPriceBdt !== undefined) {
      if (h.price_min_bdt <= constraints.maxPriceBdt) {
        // Prefer strong value within budget without punishing affordable options
        budgetScore = 0.85 + 0.15 * (h.price_min_bdt / Math.max(constraints.maxPriceBdt, 1));
      } else {
        const overshootRatio = (h.price_min_bdt - constraints.maxPriceBdt) / constraints.maxPriceBdt;
        budgetScore = Math.max(0, 0.5 - overshootRatio);
      }
    } else if (constraints.budgetTier === "luxury") {
      budgetScore =
        h.category === "5-Star" ? 1.0 : h.category === "4-Star" ? 0.85 : h.price_min_bdt >= 8000 ? 0.7 : 0.25;
    } else if (constraints.budgetTier === "budget") {
      budgetScore = h.budget_friendly || h.price_min_bdt <= 2500 ? 1.0 : 0.3;
    }

    // 2. Area match (0.30)
    const areaScore =
      constraints.areas.length === 0
        ? 0.8
        : constraints.areas.includes(h.area)
          ? 1.0
          : 0.0;

    // 3. Amenity + category + traveler preference (0.20)
    const hotelAmenitySet = new Set(h.amenities.map(normalizeAmenity));
    let amenityScore = 0.8;
    if (constraints.amenities.length > 0) {
      const hits = constraints.amenities.filter((a) => hotelAmenitySet.has(a)).length;
      amenityScore = hits / constraints.amenities.length;
    }
    if (constraints.travelerType === "family") {
      const familyTraits = ["breakfast_included", "restaurant", "parking", "lift", "generator_backup"];
      const bonus = familyTraits.filter((a) => hotelAmenitySet.has(a)).length / familyTraits.length;
      amenityScore = amenityScore * 0.75 + bonus * 0.25;
    } else if (constraints.travelerType === "couple") {
      const coupleTraits = ["sea_view", "swimming_pool", "spa", "breakfast_included"];
      const bonus = coupleTraits.filter((a) => hotelAmenitySet.has(a)).length / coupleTraits.length;
      amenityScore = amenityScore * 0.75 + bonus * 0.25;
    }

    // 4. Rating + distance + review popularity (0.15)
    const ratingNorm = Math.min(Math.max(h.rating / 5.0, 0), 1);
    const reviewBonus = Math.min((h.review_count ?? 0) / 300, 1) * 0.15;
    let distBonus = 0;
    if (constraints.beachfrontPreferred && h.distance_to_beach_km !== undefined && h.distance_to_beach_km !== null) {
      distBonus = Math.max(0, 1 - Math.min(h.distance_to_beach_km, 5) / 5) * 0.15;
    }

    const totalScore = Number(
      (
        budgetScore * 0.35 +
        areaScore * 0.3 +
        amenityScore * 0.2 +
        ratingNorm * 0.15 +
        reviewBonus +
        distBonus
      ).toFixed(3),
    );

    return {
      hotel_id: h.hotel_id || h.id,
      name_en: h.name_en || h.name.en,
      name_bn: h.name_bn || h.name.bn,
      category: h.category || "Hotel",
      area: h.area,
      area_en: h.area_en || getAreaLabel(h.area, "en", h.area_label),
      area_bn: h.area_bn || getAreaLabel(h.area, "bn", h.area_label),
      price_min_bdt: h.price_min_bdt,
      price_max_bdt: h.price_max_bdt,
      distance_to_beach_km: h.distance_to_beach_km ?? null,
      rating: h.rating,
      review_count: h.review_count ?? 0,
      amenities: h.amenities,
      is_indicative: h.is_indicative ?? !h.is_verified,
      relevance_score: totalScore,
    };
  });

  scored.sort((a, b) => {
    if (b.relevance_score !== a.relevance_score) {
      return b.relevance_score - a.relevance_score;
    }
    if (b.rating !== a.rating) {
      return b.rating - a.rating;
    }
    return a.price_min_bdt - b.price_min_bdt;
  });

  return {
    isHotelQuery: true,
    constraints,
    totalMatchingPool: pool.length,
    topHotels: scored.slice(0, limit),
  };
}

/**
 * Formats a retrieved hotel into a compact single line for slim Gemini RAG prompts.
 * Includes only: name_en, area, price_min–price_max, rating, distance_to_beach_km, and top 3 amenities.
 */
export function formatCompactHotelLine(hotel: RetrievedHotelMatch): string {
  const distText =
    hotel.distance_to_beach_km !== null && hotel.distance_to_beach_km !== undefined
      ? `${hotel.distance_to_beach_km}km from beach`
      : "beach dist N/A";
  const topAmenities = hotel.amenities.slice(0, 3).map(normalizeAmenity).join(", ") || "standard";
  return `- ${hotel.name_en} | ${hotel.area_en} | ৳${hotel.price_min_bdt}–৳${hotel.price_max_bdt} | ★${hotel.rating} | ${distText} | ${topAmenities}`;
}
