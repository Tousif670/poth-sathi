#!/usr/bin/env python3
"""Convert coxs_bazar_hotels_dataset.csv into normalized seed/hotels.json and Tier 0 JSON."""

from __future__ import annotations

import csv
import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = REPO_ROOT / "coxs_bazar_hotels_dataset.csv"
SEED_HOTELS_PATH = REPO_ROOT / "seed" / "hotels.json"

AREA_MAP: dict[str, tuple[str, str, str]] = {
    "Kolatoli": ("kolatoli", "Kolatoli", "কলাতলী"),
    "Sugandha Beach": ("sugandha", "Sugandha Beach", "সুগন্ধা বিচ"),
    "Laboni Beach": ("laboni", "Laboni Beach", "লাবণী বিচ"),
    "Marine Drive Road": ("marine_drive", "Marine Drive Road", "মেরিন ড্রাইভ রোড"),
    "Inani Beach": ("inani", "Inani Beach", "ইনানী বিচ"),
    "Himchari": ("himchari", "Himchari", "হিমছড়ি"),
    "Kolatoli Road (Town)": ("kolatoli_town", "Kolatoli Road (Town)", "কলাতলী রোড (শহর)"),
    "Dolphin Mor": ("dolphin_mor", "Dolphin Mor", "ডলফিন মোড়"),
    "Jhilongja": ("jhilongja", "Jhilongja", "ঝিলংজা"),
    "Teknaf Road": ("teknaf_road", "Teknaf Road", "টেকনাফ রোড"),
    "Ukhia": ("ukhia", "Ukhia", "উখিয়া"),
}

CATEGORY_BN_MAP: dict[str, str] = {
    "Budget": "বাজেট",
    "2-Star": "২-স্টার",
    "3-Star": "৩-স্টার",
    "4-Star": "৪-স্টার",
    "5-Star": "৫-স্টার",
}

NAME_WORD_BN_MAP: dict[str, str] = {
    "&": "অ্যান্ড",
    "Azure": "অ্যাজুর",
    "Bay": "বে",
    "Beach": "বিচ",
    "Blue": "ব্লু",
    "Breeze": "ব্রিজ",
    "Coastal": "কোস্টাল",
    "Coral": "কোরাল",
    "Cove": "কোভ",
    "Crest": "ক্রেস্ট",
    "Crystal": "ক্রিস্টাল",
    "Dolphin": "ডলফিন",
    "Dream": "ড্রিম",
    "Emerald": "এমেরাল্ড",
    "Garden": "গার্ডেন",
    "Golden": "গোল্ডেন",
    "Grand": "গ্র্যান্ড",
    "Guest": "গেস্ট",
    "Harmony": "হারমনি",
    "Haven": "হেভেন",
    "Heights": "হাইটস",
    "Horizon": "হরাইজন",
    "Hotel": "হোটেল",
    "House": "হাউস",
    "Inn": "ইন",
    "Lagoon": "লেগুন",
    "Lodge": "লজ",
    "Lotus": "লোটাস",
    "Luxury": "লাক্সারি",
    "Marina": "মেরিনা",
    "Monsoon": "মনসুন",
    "Moonlight": "মুনলাইট",
    "Nest": "নেস্ট",
    "Ocean": "ওশান",
    "Palace": "প্যালেস",
    "Palm": "পাম",
    "Paradise": "প্যারাডাইস",
    "Pearl": "পার্ল",
    "Point": "পয়েন্ট",
    "Residency": "রেসিডেন্সি",
    "Residential": "রেসিডেনশিয়াল",
    "Resort": "রিসোর্ট",
    "Royal": "রয়্যাল",
    "Sands": "স্যান্ডস",
    "Sandy": "স্যান্ডি",
    "Sea": "সি",
    "Seagull": "সিগাল",
    "Shore": "শোর",
    "Silver": "সিলভার",
    "Spa": "স্পা",
    "Star": "স্টার",
    "Suites": "স্যুইটস",
    "Sunrise": "সানরাইজ",
    "Sunset": "সানসেট",
    "Tide": "টাইড",
    "View": "ভিউ",
    "Wave": "ওয়েভ",
}

AMENITY_COLUMNS: list[tuple[str, str]] = [
    ("WiFi", "wifi"),
    ("AC", "ac"),
    ("Breakfast_Included", "breakfast_included"),
    ("Swimming_Pool", "swimming_pool"),
    ("Sea_View", "sea_view"),
    ("Restaurant", "restaurant"),
    ("Parking", "parking"),
    ("Gym", "gym"),
    ("Spa", "spa"),
    ("Airport_Pickup", "airport_pickup"),
    ("Lift", "lift"),
    ("Generator_Backup", "generator_backup"),
    ("Private_Beach_Access", "private_beach_access"),
]

_EN_TO_BN_DIGITS = str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯")


def to_bn_digits(value: str | int | float) -> str:
    return str(value).translate(_EN_TO_BN_DIGITS)


def transliterate_hotel_name(name_en: str) -> str:
    words = name_en.strip().split()
    bn_words: list[str] = []
    for word in words:
        if word not in NAME_WORD_BN_MAP:
            raise ValueError(f"Untranslated word in hotel name '{name_en}': '{word}'")
        bn_words.append(NAME_WORD_BN_MAP[word])
    return " ".join(bn_words)


def convert_csv(csv_path: Path = CSV_PATH, out_path: Path = SEED_HOTELS_PATH) -> list[dict]:
    if not csv_path.exists():
        raise FileNotFoundError(f"Dataset CSV not found: {csv_path}")

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))

    if len(rows) != 400:
        raise ValueError(f"Expected exactly 400 rows in {csv_path.name}, found {len(rows)}")

    records: list[dict] = []
    for row in rows:
        hotel_id = row["Hotel_ID"].strip()
        name_en = row["Hotel_Name"].strip()
        name_bn = transliterate_hotel_name(name_en)

        raw_location = row["Location"].strip()
        if raw_location not in AREA_MAP:
            raise ValueError(f"Unknown location '{raw_location}' for {hotel_id}")
        area_slug, area_en, area_bn = AREA_MAP[raw_location]

        category = row["Category"].strip()
        if category not in CATEGORY_BN_MAP:
            raise ValueError(f"Unknown category '{category}' for {hotel_id}")
        category_bn = CATEGORY_BN_MAP[category]

        std_price = int(float(row["Standard_Room_Price_BDT"]))
        dlx_price = int(float(row["Deluxe_Room_Price_BDT"]))
        price_min = min(std_price, dlx_price)
        price_max = max(std_price, dlx_price)

        dist_km = round(float(row["Distance_To_Beach_km"]), 1)
        rating = round(float(row["Rating"]), 1)
        review_count = int(float(row["Review_Count"]))
        total_rooms = int(float(row["Total_Rooms"]))
        price_range = row["Price_Range"].strip()
        budget_friendly = row["Budget_Friendly"].strip().lower() == "yes"

        amenities = [
            slug
            for col, slug in AMENITY_COLUMNS
            if row[col].strip().lower() == "yes"
        ]

        record = {
            "id": hotel_id,
            "hotel_id": hotel_id,
            "name": {"bn": name_bn, "en": name_en},
            "name_en": name_en,
            "name_bn": name_bn,
            "category": category,
            "area": area_slug,
            "area_label": {"bn": area_bn, "en": area_en},
            "area_en": area_en,
            "area_bn": area_bn,
            "description": {
                "bn": (
                    f"{area_bn} এলাকায় অবস্থিত {category_bn} মানের হোটেল, "
                    f"সৈকত থেকে {to_bn_digits(dist_km)} কিমি দূরে।"
                ),
                "en": f"{category} hotel in {area_en}, {dist_km} km from the beach.",
            },
            "address": {
                "bn": f"{area_bn}, কক্সবাজার",
                "en": f"{area_en}, Cox's Bazar",
            },
            "price_min_bdt": price_min,
            "price_max_bdt": price_max,
            "price_min": price_min,
            "price_max": price_max,
            "price_range": price_range,
            "budget_friendly": budget_friendly,
            "distance_to_beach_km": dist_km,
            "total_rooms": total_rooms,
            "rating": rating,
            "review_count": review_count,
            "amenities": amenities,
            "phone": None,
            "lat": None,
            "lon": None,
            "geohash": "",
            "image_url": "",
            "data_source": "coxs_bazar_hotels_dataset.csv",
            "is_verified": False,
            "is_indicative": True,
            "last_updated": "2026-12-06T00:00:00Z",
        }
        records.append(record)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(
        json.dumps(records, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return records


def main() -> None:
    try:
        records = convert_csv()
        print(f"Converted {len(records)} hotels to {SEED_HOTELS_PATH}")
    except Exception as exc:
        print(f"ERROR converting hotels CSV: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
