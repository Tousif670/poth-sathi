import { describe, expect, it } from "vitest";
import type { StaticTransportRoute } from "./staticData";
import {
  calculateRouteFare,
  extractPopularPairs,
  extractUniqueLocations,
  getDestinationOptions,
  matchRoutesForSelection,
  sortRoutesByVehicle,
} from "./fareUtils";

const SAMPLE_ROUTES: StaticTransportRoute[] = [
  {
    id: "EXAMPLE_route_001",
    route_id: "EXAMPLE_route_001",
    origin: { bn: "কলাতলী মোড়", en: "Kolatoli More" },
    destination: { bn: "লাবণী পয়েন্ট", en: "Laboni Point" },
    vehicle_type: "cng_auto",
    fare_basis: "per_vehicle",
    fare_min_bdt: 120,
    fare_max_bdt: 150,
    distance_km: 3.5,
    notes: { bn: "রিজার্ভ সিএনজি", en: "Reserved CNG" },
    data_source: "EXAMPLE",
    is_verified: false,
    last_updated: "2026-11-24T00:00:00Z",
  },
  {
    id: "EXAMPLE_route_002",
    route_id: "EXAMPLE_route_002",
    origin: { bn: "সুগন্ধা পয়েন্ট", en: "Sugandha Point" },
    destination: { bn: "লাবণী পয়েন্ট", en: "Laboni Point" },
    vehicle_type: "tomtom",
    fare_basis: "per_person",
    fare_min_bdt: 15,
    fare_max_bdt: 20,
    distance_km: 1.8,
    notes: { bn: "শেয়ার্ড টমটম", en: "Shared tomtom" },
    data_source: "EXAMPLE",
    is_verified: false,
    last_updated: "2026-11-24T00:00:00Z",
  },
  {
    id: "EXAMPLE_route_003",
    route_id: "EXAMPLE_route_003",
    origin: { bn: "কলাতলী বিচ", en: "Kolatoli Beach" },
    destination: { bn: "সুগন্ধা বিচ", en: "Sugandha Beach" },
    vehicle_type: "rickshaw",
    fare_basis: "per_vehicle",
    fare_min_bdt: 40,
    fare_max_bdt: 60,
    distance_km: 1.2,
    notes: { bn: "ব্যাটারি রিকশা", en: "Battery rickshaw" },
    data_source: "EXAMPLE",
    is_verified: false,
    last_updated: "2026-11-24T00:00:00Z",
  },
  {
    id: "EXAMPLE_route_004",
    route_id: "EXAMPLE_route_004",
    origin: { bn: "কলাতলী মোড়", en: "Kolatoli More" },
    destination: { bn: "ইনানী সৈকত", en: "Inani Beach" },
    vehicle_type: "tomtom",
    fare_basis: "per_person",
    fare_min_bdt: 50,
    fare_max_bdt: 80,
    distance_km: 22.0,
    notes: { bn: "শেয়ার্ড টমটম", en: "Shared tomtom" },
    data_source: "EXAMPLE",
    is_verified: false,
    last_updated: "2026-11-24T00:00:00Z",
  },
  {
    id: "EXAMPLE_route_005",
    route_id: "EXAMPLE_route_005",
    origin: { bn: "কলাতলী মোড়", en: "Kolatoli More" },
    destination: { bn: "ইনানী সৈকত", en: "Inani Beach" },
    vehicle_type: "cng_auto",
    fare_basis: "per_vehicle",
    fare_min_bdt: 500,
    fare_max_bdt: 700,
    distance_km: 22.0,
    notes: { bn: "রিজার্ভ সিএনজি", en: "Reserved CNG" },
    data_source: "EXAMPLE",
    is_verified: false,
    last_updated: "2026-11-24T00:00:00Z",
  },
];

describe("fareUtils", () => {
  it("extracts unique bilingual locations preserving first-seen order", () => {
    const locations = extractUniqueLocations(SAMPLE_ROUTES);
    expect(locations.map((loc) => loc.key)).toEqual([
      "Kolatoli More",
      "Laboni Point",
      "Sugandha Point",
      "Kolatoli Beach",
      "Sugandha Beach",
      "Inani Beach",
    ]);
    expect(locations[0].label.bn).toBe("কলাতলী মোড়");
  });

  it("extracts deduplicated popular route pairs", () => {
    const pairs = extractPopularPairs(SAMPLE_ROUTES);
    expect(pairs).toHaveLength(4);
    expect(
      pairs.filter(
        (pair) =>
          pair.origin.key === "Kolatoli More" && pair.destination.key === "Inani Beach",
      ),
    ).toHaveLength(1);
  });

  it("returns all routes when origin and destination are empty", () => {
    const result = matchRoutesForSelection(SAMPLE_ROUTES, "", "");
    expect(result.matchType).toBe("all");
    expect(result.matched).toHaveLength(SAMPLE_ROUTES.length);
  });

  it("matches exact routes bidirectionally across vehicle types", () => {
    const forward = matchRoutesForSelection(SAMPLE_ROUTES, "Kolatoli More", "Inani Beach");
    expect(forward.matchType).toBe("exact");
    expect(forward.matched.map((r) => r.vehicle_type)).toEqual(["tomtom", "cng_auto"]);

    const swapped = matchRoutesForSelection(SAMPLE_ROUTES, "Inani Beach", "Kolatoli More");
    expect(swapped.matchType).toBe("exact");
    expect(swapped.matched.map((r) => r.vehicle_type)).toEqual(["tomtom", "cng_auto"]);
  });

  it("falls back to zone-alias matching when exact point pair has no direct entry", () => {
    const result = matchRoutesForSelection(SAMPLE_ROUTES, "Kolatoli More", "Sugandha Point");
    expect(result.matchType).toBe("zone");
    expect(result.matched).toHaveLength(1);
    expect(result.matched[0].route_id).toBe("EXAMPLE_route_003");
  });

  it("returns empty match when origin and destination are identical", () => {
    const result = matchRoutesForSelection(SAMPLE_ROUTES, "Kolatoli More", "Kolatoli More");
    expect(result.matchType).toBe("none");
    expect(result.matched).toHaveLength(0);
  });

  it("supports single-endpoint partial filtering", () => {
    const result = matchRoutesForSelection(SAMPLE_ROUTES, "Laboni Point", "");
    expect(result.matchType).toBe("partial");
    expect(result.matched.map((r) => r.route_id)).toEqual([
      "EXAMPLE_route_001",
      "EXAMPLE_route_002",
    ]);
  });

  it("calculates D22 fares: multiplies per_person and keeps per_vehicle flat", () => {
    const perPersonRoute = SAMPLE_ROUTES[3]; // 50-80 BDT per_person
    const perVehicleRoute = SAMPLE_ROUTES[4]; // 500-700 BDT per_vehicle

    const personCalc = calculateRouteFare(perPersonRoute, 3);
    expect(personCalc.minTotal).toBe(150);
    expect(personCalc.maxTotal).toBe(240);
    expect(personCalc.multiplier).toBe(3);

    const vehicleCalc = calculateRouteFare(perVehicleRoute, 3);
    expect(vehicleCalc.minTotal).toBe(500);
    expect(vehicleCalc.maxTotal).toBe(700);
    expect(vehicleCalc.multiplier).toBe(1);
  });

  it("filters destination options excluding the selected origin case-insensitively", () => {
    const locations = extractUniqueLocations(SAMPLE_ROUTES);
    expect(getDestinationOptions(locations, "")).toEqual(locations);

    const filtered = getDestinationOptions(locations, "  kolatoli more ");
    expect(filtered.map((loc) => loc.key)).not.toContain("Kolatoli More");
    expect(filtered).toHaveLength(locations.length - 1);
  });

  it("sorts routes in CNG Auto, Tomtom, Rickshaw order without mutating input", () => {
    const input = [SAMPLE_ROUTES[2], SAMPLE_ROUTES[1], SAMPLE_ROUTES[0]]; // rickshaw, tomtom, cng_auto
    const sorted = sortRoutesByVehicle(input);

    expect(sorted.map((r) => r.vehicle_type)).toEqual(["cng_auto", "tomtom", "rickshaw"]);
    expect(input.map((r) => r.vehicle_type)).toEqual(["rickshaw", "tomtom", "cng_auto"]);
  });
});
