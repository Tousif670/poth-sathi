from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.models.common import BilingualText, MetadataMixin

HotelArea = Literal[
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
]
HotelSort = Literal["match", "price_asc", "price_desc", "rating", "beach_dist"]


class HotelDoc(MetadataMixin):
    id: str = ""
    hotel_id: str = ""
    name: BilingualText
    area: HotelArea
    area_label: BilingualText | None = None
    category: str | None = None
    description: BilingualText | None = None
    price_min_bdt: int | float
    price_max_bdt: int | float
    price_range: str | None = None
    budget_friendly: bool | None = None
    distance_to_beach_km: float | None = None
    review_count: int = 0
    amenities: list[str] = Field(default_factory=list)
    rating: float | None = 0.0
    address: BilingualText | None = None
    phone: str | None = None
    lat: float | None = None
    lon: float | None = None
    geohash: str = ""
    image_url: str = ""
    is_indicative: bool = True

    @model_validator(mode="after")
    def sync_id_and_hotel_id(self) -> "HotelDoc":
        if not self.id and self.hotel_id:
            self.id = self.hotel_id
        elif not self.hotel_id and self.id:
            self.hotel_id = self.id
        return self


class HotelListItem(MetadataMixin):
    hotel_id: str
    name: str
    name_bilingual: BilingualText
    area: HotelArea
    area_label: BilingualText | None = None
    category: str | None = None
    description: str | None = None
    description_bilingual: BilingualText | None = None
    address: str | None = None
    address_bilingual: BilingualText | None = None
    price_min_bdt: int | float
    price_max_bdt: int | float
    price_range: str | None = None
    budget_friendly: bool | None = None
    distance_to_beach_km: float | None = None
    review_count: int = 0
    amenities: list[str] = Field(default_factory=list)
    rating: float
    phone: str | None = None
    lat: float | None = None
    lon: float | None = None
    image_url: str = ""
    is_indicative: bool = True
    match_score: float = 1.0


class HotelListResponse(BaseModel):
    items: list[HotelListItem]
    total: int
    limit: int
    offset: int
