import json
from pathlib import Path

from google.api_core.exceptions import GoogleAPICallError
from google.cloud.firestore_v1.client import Client

from app.core.config import get_settings
from app.core.errors import DatabaseUnavailableError
from app.core.firebase import get_firestore_client
from app.core.logging import logger
from app.models.hotel import HotelDoc

HOTELS_COLLECTION = "hotels"
SEED_HOTELS_PATH = Path(__file__).resolve().parent.parent.parent.parent / "seed" / "hotels.json"


def _load_seed_hotels() -> list[HotelDoc]:
    if not SEED_HOTELS_PATH.exists():
        return []
    raw = json.loads(SEED_HOTELS_PATH.read_text(encoding="utf-8"))
    return [HotelDoc.model_validate(item) for item in raw]


class HotelRepository:
    """Firestore repository for hotels/{hotel_id} documents."""

    def __init__(self, db: Client | None = None) -> None:
        self._db = db

    @property
    def db(self) -> Client:
        return self._db if self._db is not None else get_firestore_client()

    def list_all(self) -> list[HotelDoc]:
        try:
            docs = list(
                self.db.collection(HOTELS_COLLECTION).stream(retry=None, timeout=2.0)
            )
            results: list[HotelDoc] = []
            for snap in docs:
                data = snap.to_dict() or {}
                data.setdefault("id", snap.id)
                data.setdefault("hotel_id", snap.id)
                results.append(HotelDoc.model_validate(data))
            if results:
                return results
        except GoogleAPICallError as exc:
            if get_settings().APP_ENV == "prod":
                raise DatabaseUnavailableError() from exc
            logger.warning(
                "HotelRepository Firestore unavailable in dev/test; falling back to seed."
            )
        except Exception as exc:
            if get_settings().APP_ENV == "prod":
                raise DatabaseUnavailableError() from exc
            logger.warning(f"HotelRepository error ({type(exc).__name__}); falling back to seed.")

        if get_settings().APP_ENV != "prod":
            return _load_seed_hotels()
        return []

    def get_by_id(self, hotel_id: str) -> HotelDoc | None:
        try:
            snap = (
                self.db.collection(HOTELS_COLLECTION)
                .document(hotel_id)
                .get(retry=None, timeout=2.0)
            )
            if snap.exists:
                data = snap.to_dict() or {}
                data.setdefault("id", snap.id)
                data.setdefault("hotel_id", snap.id)
                return HotelDoc.model_validate(data)
        except GoogleAPICallError as exc:
            if get_settings().APP_ENV == "prod":
                raise DatabaseUnavailableError() from exc
        except Exception as exc:
            if get_settings().APP_ENV == "prod":
                raise DatabaseUnavailableError() from exc

        if get_settings().APP_ENV != "prod":
            for doc in _load_seed_hotels():
                if doc.hotel_id == hotel_id or doc.id == hotel_id:
                    return doc
        return None
