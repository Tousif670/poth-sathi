from typing import Any

TOOL_DECLARATIONS: list[dict[str, Any]] = [
    {
        "name": "search_hotels",
        "description": (
            "Search the verified Cox's Bazar hotel database. Filter by area, max_price_bdt, "
            "and amenities. Returns hotel cards with names, prices, ratings, and locations."
        ),
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "area": {
                    "type": "STRING",
                    "enum": [
                        "kolatoli",
                        "sugandha",
                        "laboni",
                        "marine_drive",
                        "inani",
                        "himchari",
                        "kolatoli_town",
                        "dolphin_mor",
                        "jhilongja",
                        "teknaf_road",
                        "ukhia",
                    ],
                    "description": "Cox's Bazar hotel area/location zone",
                },
                "category": {
                    "type": "STRING",
                    "enum": ["Budget", "2-Star", "3-Star", "4-Star", "5-Star"],
                    "description": "Optional hotel star category",
                },
                "max_price_bdt": {
                    "type": "INTEGER",
                    "description": "Maximum nightly tariff budget in BDT (D27)",
                },
                "amenities": {
                    "type": "ARRAY",
                    "items": {"type": "STRING"},
                    "description": "Required amenities such as ['wifi', 'ac', 'sea_view', 'swimming_pool', 'breakfast_included', 'parking']",
                },
            },
        },
    },
    {
        "name": "find_nearby",
        "description": (
            "Find Cox's Bazar locations, beach zones, and nearby essential places by category "
            "(hospital, pharmacy, atm, mosque, police, or all)."
        ),
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "category": {
                    "type": "STRING",
                    "enum": ["hospital", "pharmacy", "atm", "mosque", "police", "all"],
                    "description": "Place category (use 'all' for general location queries)",
                },
                "latitude": {"type": "NUMBER", "description": "Optional user latitude"},
                "longitude": {"type": "NUMBER", "description": "Optional user longitude"},
                "limit": {"type": "INTEGER", "description": "Max results (default 5)"},
            },
        },
    },
    {
        "name": "calculate_fare",
        "description": (
            "Calculate estimated local transport fare between origin and destination in "
            "Cox's Bazar (D22)."
        ),
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "origin": {"type": "STRING", "description": "Starting location"},
                "destination": {"type": "STRING", "description": "Destination location"},
                "mode": {
                    "type": "STRING",
                    "description": "Optional vehicle mode (cng, tomtom, rickshaw)",
                },
                "passengers": {
                    "type": "INTEGER",
                    "description": "Optional passenger count (multiplies fare when per_person)",
                },
            },
            "required": ["origin", "destination"],
        },
    },
    {
        "name": "get_beach_status",
        "description": (
            "Get current beach safety flag status across Cox's Bazar zones (kolatoli, "
            "sugandha, laboni; D23)."
        ),
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "zone": {
                    "type": "STRING",
                    "enum": ["kolatoli", "sugandha", "laboni"],
                    "description": "Optional beach zone; returns all 3 zones if omitted.",
                }
            },
        },
    },
    {
        "name": "search_knowledge",
        "description": (
            "Search the curated Cox's Bazar knowledge base for safety tips, cultural "
            "etiquette, food guide, and transport advice."
        ),
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "query": {
                    "type": "STRING",
                    "description": "Search query in Bengali or English",
                }
            },
            "required": ["query"],
        },
    },
]
