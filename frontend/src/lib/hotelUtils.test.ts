import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_HOTEL_FILTERS,
  HOTEL_AREA_OPTIONS,
  extractHotelQueryConstraints,
  filterAndSortHotels,
  formatCompactHotelLine,
  hasHotelIntent,
  retrieveMatchingHotels,
} from "./hotelUtils";
import type { StaticHotel } from "./staticData";

const HOTELS_JSON_PATH = path.resolve(__dirname, "../../public/static/hotels.json");
const allHotels: StaticHotel[] = JSON.parse(
  fs.readFileSync(HOTELS_JSON_PATH, "utf-8"),
) as StaticHotel[];

describe("400-hotel dataset & hotelUtils", () => {
  it("loads all 400 normalized hotels across all 11 Cox's Bazar zones", () => {
    expect(allHotels).toHaveLength(400);
    const areas = new Set(allHotels.map((h) => h.area));
    expect(areas.size).toBe(11);
    for (const opt of HOTEL_AREA_OPTIONS) {
      expect(areas.has(opt.id)).toBe(true);
    }
    for (const hotel of allHotels) {
      expect(hotel.price_min_bdt).toBeLessThanOrEqual(hotel.price_max_bdt);
      expect(hotel.name.bn.length).toBeGreaterThan(0);
      expect(hotel.name.en.length).toBeGreaterThan(0);
      expect(hotel.is_indicative).toBe(true);
    }
  });

  it("filters by area, category, max budget, min rating, amenities, and supports all 4 sorts", () => {
    const filtered = filterAndSortHotels(allHotels, {
      ...DEFAULT_HOTEL_FILTERS,
      area: "kolatoli",
      category: "3-Star",
      maxPriceBdt: 8000,
      minRating: 3.5,
      amenities: ["wifi", "ac"],
      sort: "price_asc",
    });

    expect(filtered.length).toBeGreaterThan(0);
    for (let i = 0; i < filtered.length; i += 1) {
      const h = filtered[i];
      expect(h.area).toBe("kolatoli");
      expect(h.category).toBe("3-Star");
      expect(h.price_min_bdt).toBeLessThanOrEqual(8000);
      expect(h.rating).toBeGreaterThanOrEqual(3.5);
      expect(h.amenities).toContain("wifi");
      expect(h.amenities).toContain("ac");
      if (i > 0) {
        expect(h.price_min_bdt).toBeGreaterThanOrEqual(filtered[i - 1].price_min_bdt);
      }
    }

    const byDist = filterAndSortHotels(allHotels, {
      ...DEFAULT_HOTEL_FILTERS,
      area: "sugandha",
      sort: "beach_dist",
    });
    for (let i = 1; i < byDist.length; i += 1) {
      expect(byDist[i].distance_to_beach_km ?? 999).toBeGreaterThanOrEqual(
        byDist[i - 1].distance_to_beach_km ?? 999,
      );
    }

    const byRating = filterAndSortHotels(allHotels, {
      ...DEFAULT_HOTEL_FILTERS,
      sort: "rating",
    });
    for (let i = 1; i < 20; i += 1) {
      expect(byRating[i].rating).toBeLessThanOrEqual(byRating[i - 1].rating);
    }
  });

  it("detects hotel intent and extracts bilingual location, budget, and amenity constraints", () => {
    expect(hasHotelIntent("Suggest hotels in Kolatoli under 3000 with sea view")).toBe(true);
    expect(hasHotelIntent("কলাতলী থেকে ইনানী ভাড়া কত?")).toBe(false);

    const enConstraints = extractHotelQueryConstraints(
      "Need a family beachfront hotel in Kolatoli under 3000 with sea view and pool",
    );
    expect(enConstraints.areas).toContain("kolatoli");
    expect(enConstraints.maxPriceBdt).toBe(3000);
    expect(enConstraints.amenities).toContain("sea_view");
    expect(enConstraints.amenities).toContain("swimming_pool");
    expect(enConstraints.beachfrontPreferred).toBe(true);
    expect(enConstraints.travelerType).toBe("family");

    const bnConstraints = extractHotelQueryConstraints(
      "ইনানী বিচে ২৫০০ টাকার মধ্যে ব্রেকফাস্ট সহ হোটেল দরকার",
    );
    expect(bnConstraints.areas).toContain("inani");
    expect(bnConstraints.maxPriceBdt).toBe(2500);
    expect(bnConstraints.amenities).toContain("breakfast_included");

    const luxuryConstraints = extractHotelQueryConstraints(
      "Luxury 5-star couple resort with spa on Marine Drive",
    );
    expect(luxuryConstraints.areas).toContain("marine_drive");
    expect(luxuryConstraints.category).toBe("5-Star");
    expect(luxuryConstraints.budgetTier).toBe("luxury");
    expect(luxuryConstraints.travelerType).toBe("couple");
    expect(luxuryConstraints.amenities).toContain("spa");
  });

  it("retrieves at most 5 relevant hotels matching user budget, location, and amenities", () => {
    const res = retrieveMatchingHotels(
      allHotels,
      "Suggest hotels in Kolatoli under 3500 BDT with wifi and ac",
      [],
    );
    expect(res.isHotelQuery).toBe(true);
    expect(res.topHotels.length).toBeGreaterThan(0);
    expect(res.topHotels.length).toBeLessThanOrEqual(5);
    for (const h of res.topHotels) {
      expect(h.area).toBe("kolatoli");
      expect(h.price_min_bdt).toBeLessThanOrEqual(3500);
    }
  });

  it("matches Banglish query 'marin drive road e boudget er moddhe hotel khoje daw' and formats compact lines", () => {
    const query = "marin drive road e boudget er moddhe hotel khoje daw";
    expect(hasHotelIntent(query)).toBe(true);

    const constraints = extractHotelQueryConstraints(query);
    expect(constraints.areas).toContain("marine_drive");
    expect(constraints.budgetTier).toBe("budget");
    expect(constraints.maxPriceBdt).toBe(2500);

    const res = retrieveMatchingHotels(allHotels, query);
    expect(res.isHotelQuery).toBe(true);
    expect(res.topHotels.length).toBeGreaterThan(0);
    expect(res.topHotels.length).toBeLessThanOrEqual(5);
    for (const h of res.topHotels) {
      expect(h.area).toBe("marine_drive");
      expect(h.price_min_bdt).toBeLessThanOrEqual(2500);

      const line = formatCompactHotelLine({
        ...h,
        amenities: ["wifi", "ac", "sea_view", "parking"],
      });
      expect(line).not.toContain("\n");
      expect(line).toContain(h.name_en);
      expect(line).toContain(h.area_en);
      expect(line).toContain(`৳${h.price_min_bdt}–৳${h.price_max_bdt}`);
      expect(line).toContain(`★${h.rating}`);
      expect(line).toContain("km from beach");
      expect(line).toContain("wifi, ac, sea_view");
      expect(line).not.toContain("parking");
    }
  });
});
