import type { StaticTransportRoute } from "@/lib/staticData";
import type { BilingualText } from "@/lib/utils";

export interface LocationOption {
  key: string;
  label: BilingualText;
}

export interface RoutePairOption {
  origin: LocationOption;
  destination: LocationOption;
}

export type RouteMatchType = "all" | "exact" | "zone" | "partial" | "none";

export interface RouteMatchResult {
  matched: StaticTransportRoute[];
  matchType: RouteMatchType;
}

export interface CalculatedFare {
  minTotal: number;
  maxTotal: number;
  unitMin: number;
  unitMax: number;
  multiplier: number;
  passengers: number;
}

export const VEHICLE_SORT_ORDER: Record<StaticTransportRoute["vehicle_type"], number> = {
  cng_auto: 0,
  tomtom: 1,
  rickshaw: 2,
};

export const VEHICLE_META: Record<
  StaticTransportRoute["vehicle_type"],
  { short: BilingualText; full: BilingualText }
> = {
  cng_auto: {
    short: { bn: "সিএনজি অটো", en: "CNG Auto" },
    full: { bn: "সিএনজি অটো (CNG Auto)", en: "CNG Auto" },
  },
  tomtom: {
    short: { bn: "টমটম", en: "Tomtom" },
    full: { bn: "টমটম / ইজিবাইক (Tomtom)", en: "Tomtom (Easy-bike)" },
  },
  rickshaw: {
    short: { bn: "রিকশা", en: "Rickshaw" },
    full: { bn: "ব্যাটারি রিকশা (Rickshaw)", en: "Battery Rickshaw" },
  },
};

/**
 * Sorts matched routes in consistent vehicle order: CNG Auto, Tomtom, Rickshaw.
 */
export function sortRoutesByVehicle(routes: StaticTransportRoute[]): StaticTransportRoute[] {
  return [...routes].sort(
    (a, b) => (VEHICLE_SORT_ORDER[a.vehicle_type] ?? 99) - (VEHICLE_SORT_ORDER[b.vehicle_type] ?? 99),
  );
}

/**
 * Filters destination options to exclude the currently selected origin.
 */
export function getDestinationOptions(
  locations: LocationOption[],
  selectedOriginKey: string,
): LocationOption[] {
  const originNormalized = selectedOriginKey.trim().toLowerCase();
  if (!originNormalized) return locations;
  return locations.filter((loc) => loc.key.trim().toLowerCase() !== originNormalized);
}

export const LOCATION_ZONE_ALIASES: Record<string, string[]> = {
  kolatoli: ["kolatoli", "কলাতলী", "কলাতলি"],
  sugandha: ["sugandha", "সুগন্ধা"],
  laboni: ["laboni", "লাবণী", "লাবনী"],
  inani: ["inani", "ইনানী", "ইনানি"],
  himchari: ["himchari", "হিমছড়ি", "হিমছড়ি"],
  bus_terminal: ["bus terminal", "বাস টার্মিনাল"],
  airport: ["airport", "এয়ারপোর্ট", "এয়ারপোর্ট"],
};

/**
 * Extracts deduplicated origin/destination location options from loaded routes.
 */
export function extractUniqueLocations(routes: StaticTransportRoute[]): LocationOption[] {
  const seen = new Set<string>();
  const locations: LocationOption[] = [];

  const addLocation = (text: BilingualText | undefined) => {
    if (!text) return;
    const key = text.en.trim();
    const normalized = key.toLowerCase();
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    locations.push({ key, label: text });
  };

  for (const route of routes) {
    addLocation(route.origin);
    addLocation(route.destination);
  }

  return locations;
}

/**
 * Extracts unique (origin, destination) route pairs strictly from available routes.
 */
export function extractPopularPairs(routes: StaticTransportRoute[]): RoutePairOption[] {
  const seen = new Set<string>();
  const pairs: RoutePairOption[] = [];

  for (const route of routes) {
    const originKey = route.origin.en.trim();
    const destKey = route.destination.en.trim();
    if (!originKey || !destKey) continue;

    const pairId = `${originKey.toLowerCase()}->${destKey.toLowerCase()}`;
    if (seen.has(pairId)) continue;
    seen.add(pairId);

    pairs.push({
      origin: { key: originKey, label: route.origin },
      destination: { key: destKey, label: route.destination },
    });
  }

  return pairs;
}

/**
 * Resolves a location string to its canonical Cox's Bazar zone key if known.
 */
export function getLocationZone(value: string): string | null {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return null;

  for (const [zone, tokens] of Object.entries(LOCATION_ZONE_ALIASES)) {
    if (zone === normalized || tokens.some((token) => normalized.includes(token))) {
      return zone;
    }
  }
  return null;
}

function matchesExact(text: BilingualText, keyLower: string): boolean {
  return text.en.trim().toLowerCase() === keyLower;
}

function matchesZone(text: BilingualText, keyLower: string): boolean {
  const targetZone = getLocationZone(keyLower);
  if (!targetZone) return false;
  return getLocationZone(text.en) === targetZone || getLocationZone(text.bn) === targetZone;
}

/**
 * Matches routes bidirectionally by exact location key, with zone-alias fallback.
 */
export function matchRoutesForSelection(
  routes: StaticTransportRoute[],
  originKey: string,
  destinationKey: string,
): RouteMatchResult {
  const from = originKey.trim().toLowerCase();
  const to = destinationKey.trim().toLowerCase();

  if (!from && !to) {
    return { matched: routes, matchType: "all" };
  }

  if (!from || !to) {
    const single = from || to;
    const exactSingle = routes.filter(
      (r) => matchesExact(r.origin, single) || matchesExact(r.destination, single),
    );
    if (exactSingle.length > 0) {
      return { matched: exactSingle, matchType: "partial" };
    }
    const zoneSingle = routes.filter(
      (r) => matchesZone(r.origin, single) || matchesZone(r.destination, single),
    );
    return { matched: zoneSingle, matchType: zoneSingle.length > 0 ? "partial" : "none" };
  }

  if (from === to) {
    return { matched: [], matchType: "none" };
  }

  const exactMatches = routes.filter(
    (r) =>
      (matchesExact(r.origin, from) && matchesExact(r.destination, to)) ||
      (matchesExact(r.origin, to) && matchesExact(r.destination, from)),
  );
  if (exactMatches.length > 0) {
    return { matched: exactMatches, matchType: "exact" };
  }

  const fromZone = getLocationZone(from);
  const toZone = getLocationZone(to);
  if (fromZone && toZone && fromZone !== toZone) {
    const zoneMatches = routes.filter(
      (r) =>
        (matchesZone(r.origin, from) && matchesZone(r.destination, to)) ||
        (matchesZone(r.origin, to) && matchesZone(r.destination, from)),
    );
    if (zoneMatches.length > 0) {
      return { matched: zoneMatches, matchType: "zone" };
    }
  }

  return { matched: [], matchType: "none" };
}

/**
 * Calculates total fare range per D22: passengers multiplies fare only for per_person basis.
 */
export function calculateRouteFare(
  route: StaticTransportRoute,
  passengers: number,
): CalculatedFare {
  const safePassengers = Math.max(1, Math.min(20, Math.floor(passengers) || 1));
  const multiplier = route.fare_basis === "per_person" ? safePassengers : 1;

  return {
    minTotal: route.fare_min_bdt * multiplier,
    maxTotal: route.fare_max_bdt * multiplier,
    unitMin: route.fare_min_bdt,
    unitMax: route.fare_max_bdt,
    multiplier,
    passengers: safePassengers,
  };
}
