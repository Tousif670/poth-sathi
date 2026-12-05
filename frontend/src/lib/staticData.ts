import type { BilingualText } from "./utils";

export interface ReferenceMetadata {
  data_source: string;
  is_verified: boolean;
  last_updated: string;
}

export type HotelArea =
  | "kolatoli"
  | "sugandha"
  | "laboni"
  | "marine_drive"
  | "inani"
  | "himchari"
  | "kolatoli_town"
  | "dolphin_mor"
  | "jhilongja"
  | "teknaf_road"
  | "ukhia";

export type HotelCategory = "Budget" | "2-Star" | "3-Star" | "4-Star" | "5-Star";

export interface StaticHotel extends ReferenceMetadata {
  id: string;
  hotel_id: string;
  name: BilingualText;
  name_en?: string;
  name_bn?: string;
  category?: HotelCategory | string;
  area: HotelArea;
  area_label?: BilingualText;
  area_en?: string;
  area_bn?: string;
  description: BilingualText;
  price_min_bdt: number;
  price_max_bdt: number;
  price_min?: number;
  price_max?: number;
  price_range?: string;
  budget_friendly?: boolean;
  distance_to_beach_km?: number | null;
  total_rooms?: number;
  amenities: string[];
  rating: number;
  review_count?: number;
  address: BilingualText;
  phone?: string | null;
  lat?: number | null;
  lon?: number | null;
  geohash?: string;
  image_url?: string;
  is_indicative?: boolean;
  match_score?: number;
}

export interface StaticPlace extends ReferenceMetadata {
  id: string;
  place_id: string;
  name: BilingualText;
  category: "hospital" | "pharmacy" | "police" | "atm" | "mosque" | "other";
  description: BilingualText;
  address: BilingualText;
  phone: string;
  opening_hours: string;
  lat: number;
  lon: number;
  geohash?: string;
  distance_km?: number;
}

export interface StaticTransportRoute extends ReferenceMetadata {
  id: string;
  route_id: string;
  origin: BilingualText;
  destination: BilingualText;
  vehicle_type: "cng_auto" | "tomtom" | "rickshaw";
  fare_basis: "per_vehicle" | "per_person";
  fare_min_bdt: number;
  fare_max_bdt: number;
  distance_km: number;
  notes: BilingualText;
}

export interface StaticBeachStatus extends ReferenceMetadata {
  id: string;
  zone_id: "kolatoli" | "sugandha" | "laboni";
  zone_name: BilingualText;
  flag_colour: "green" | "yellow" | "red";
  note: BilingualText;
  set_by: string;
  is_outdated?: boolean;
}

export interface StaticEmergencyContact {
  id: string;
  service: BilingualText;
  number: string;
  status: string;
}

export async function loadTier0Json<T>(
  filename: string,
  fallback: T[] = [],
): Promise<T[]> {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.replace(/\/+$/, "") || "";
  const url = `${basePath}/static/${filename}`;
  try {
    const response = await fetch(url);
    if (!response.ok) {
      if (process.env.NODE_ENV !== "production") {
        console.warn(
          `[Tier0] Failed to fetch ${url} (HTTP ${response.status} ${response.statusText})`,
        );
      }
      return fallback;
    }
    const data: unknown = await response.json();
    if (!Array.isArray(data)) {
      if (process.env.NODE_ENV !== "production") {
        console.warn(`[Tier0] Expected JSON array from ${url}, received non-array payload`);
      }
      return fallback;
    }
    return data as T[];
  } catch (error: unknown) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        `[Tier0] Error loading or parsing ${url}:`,
        error instanceof Error ? error.message : "Unknown error",
      );
    }
    return fallback;
  }
}
