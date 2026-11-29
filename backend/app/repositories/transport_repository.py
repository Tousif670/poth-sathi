import json
from pathlib import Path

from google.api_core.exceptions import GoogleAPICallError
from google.cloud.firestore_v1.client import Client

from app.core.config import get_settings
from app.core.errors import DatabaseUnavailableError
from app.core.firebase import get_firestore_client
from app.core.logging import logger
from app.models.transport import RouteDoc

TRANSPORT_ROUTES_COLLECTION = "transport_routes"
SEED_ROUTES_PATH = (
    Path(__file__).resolve().parent.parent.parent.parent / "seed" / "transport_routes.json"
)


def _load_seed_routes() -> list[RouteDoc]:
    if not SEED_ROUTES_PATH.exists():
        return []
    raw = json.loads(SEED_ROUTES_PATH.read_text(encoding="utf-8"))
    return [RouteDoc.model_validate(item) for item in raw]


class TransportRepository:
    """Firestore repository for transport_routes/{route_id} documents (D22)."""

    def __init__(self, db: Client | None = None) -> None:
        self._db = db

    @property
    def db(self) -> Client:
        return self._db if self._db is not None else get_firestore_client()

    def list_all(self) -> list[RouteDoc]:
        try:
            docs = list(
                self.db.collection(TRANSPORT_ROUTES_COLLECTION).stream(retry=None, timeout=2.0)
            )
            results: list[RouteDoc] = []
            for snap in docs:
                data = snap.to_dict() or {}
                data.setdefault("id", snap.id)
                data.setdefault("route_id", snap.id)
                results.append(RouteDoc.model_validate(data))
            if results:
                return results
        except GoogleAPICallError as exc:
            if get_settings().APP_ENV == "prod":
                raise DatabaseUnavailableError() from exc
            logger.warning(
                "TransportRepository Firestore unavailable in dev/test; falling back to seed."
            )
        except Exception as exc:
            if get_settings().APP_ENV == "prod":
                raise DatabaseUnavailableError() from exc
            logger.warning(
                f"TransportRepository error ({type(exc).__name__}); falling back to seed."
            )

        if get_settings().APP_ENV != "prod":
            return _load_seed_routes()
        return []
