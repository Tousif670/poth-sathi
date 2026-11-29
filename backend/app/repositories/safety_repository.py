import json
import uuid
from datetime import UTC, datetime
from pathlib import Path

from google.api_core.exceptions import GoogleAPICallError
from google.cloud.firestore_v1.client import Client

from app.core.config import get_settings
from app.core.errors import DatabaseUnavailableError
from app.core.firebase import get_firestore_client
from app.core.logging import logger
from app.models.safety import BeachStatusDoc, BeachZoneId, FlagColour, SOSEventDoc

BEACH_STATUS_COLLECTION = "beach_status"
SOS_EVENTS_COLLECTION = "sos_events"
SEED_BEACH_STATUS_PATH = (
    Path(__file__).resolve().parent.parent.parent.parent / "seed" / "beach_status.json"
)


def _load_seed_beach_status() -> list[BeachStatusDoc]:
    if not SEED_BEACH_STATUS_PATH.exists():
        return []
    raw = json.loads(SEED_BEACH_STATUS_PATH.read_text(encoding="utf-8"))
    return [BeachStatusDoc.model_validate(item) for item in raw]


class SafetyRepository:
    """Firestore repository for beach_status/{zone_id} and sos_events/{sos_id}."""

    def __init__(self, db: Client | None = None) -> None:
        self._db = db

    @property
    def db(self) -> Client:
        return self._db if self._db is not None else get_firestore_client()

    def list_beach_status(self) -> list[BeachStatusDoc]:
        try:
            docs = list(
                self.db.collection(BEACH_STATUS_COLLECTION).stream(retry=None, timeout=2.0)
            )
            results: list[BeachStatusDoc] = []
            for snap in docs:
                data = snap.to_dict() or {}
                data.setdefault("id", snap.id)
                data.setdefault("zone_id", snap.id)
                results.append(BeachStatusDoc.model_validate(data))
            if results:
                return results
        except GoogleAPICallError as exc:
            if get_settings().APP_ENV == "prod":
                raise DatabaseUnavailableError() from exc
            logger.warning(
                "SafetyRepository Firestore unavailable in dev/test; falling back to seed."
            )
        except Exception as exc:
            if get_settings().APP_ENV == "prod":
                raise DatabaseUnavailableError() from exc
            logger.warning(f"SafetyRepository error ({type(exc).__name__}); falling back to seed.")

        if get_settings().APP_ENV != "prod":
            return _load_seed_beach_status()
        return []

    def update_beach_flag(
        self,
        zone_id: BeachZoneId,
        flag_colour: FlagColour,
        note_bn: str,
        note_en: str,
        set_by: str,
    ) -> BeachStatusDoc:
        now_iso = datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
        doc_ref = self.db.collection(BEACH_STATUS_COLLECTION).document(zone_id)
        try:
            snap = doc_ref.get()
            existing = snap.to_dict() if snap.exists else {}
            payload = {
                **(existing or {}),
                "id": zone_id,
                "zone_id": zone_id,
                "zone_name": (existing or {}).get(
                    "zone_name",
                    {"bn": zone_id, "en": zone_id.capitalize()},
                ),
                "flag_colour": flag_colour,
                "note": {"bn": note_bn, "en": note_en},
                "set_by": set_by,
                "last_updated": now_iso,
                "data_source": "admin_update",
                "is_verified": True,
            }
            doc_ref.set(payload)
        except GoogleAPICallError as exc:
            raise DatabaseUnavailableError() from exc

        return BeachStatusDoc.model_validate(payload)

    def create_sos_event(
        self,
        trigger_type: str,
        lat: float | None = None,
        lng: float | None = None,
        uid: str | None = None,
    ) -> SOSEventDoc:
        sos_id = f"sos_{uuid.uuid4().hex[:10]}"
        event = SOSEventDoc(
            sos_id=sos_id,
            uid=uid,
            trigger_type=trigger_type,  # type: ignore[arg-type]
            lat=lat,
            lng=lng,
            created_at=datetime.now(UTC),
        )
        try:
            self.db.collection(SOS_EVENTS_COLLECTION).document(sos_id).set(event.model_dump())
        except GoogleAPICallError as exc:
            raise DatabaseUnavailableError() from exc
        return event
