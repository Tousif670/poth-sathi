import json
from pathlib import Path

from google.api_core.exceptions import GoogleAPICallError
from google.cloud.firestore_v1.client import Client

from app.core.config import get_settings
from app.core.errors import DatabaseUnavailableError
from app.core.firebase import get_firestore_client
from app.core.logging import logger
from app.models.kb import KBChunkDoc

KB_CHUNKS_COLLECTION = "kb_chunks"
SEED_KB_PATH = Path(__file__).resolve().parent.parent.parent.parent / "seed" / "kb_chunks.json"


def _load_seed_kb() -> list[KBChunkDoc]:
    if not SEED_KB_PATH.exists():
        return []
    raw = json.loads(SEED_KB_PATH.read_text(encoding="utf-8"))
    return [KBChunkDoc.model_validate(item) for item in raw]


class KBRepository:
    """Firestore repository for kb_chunks/{chunk_id} documents."""

    def __init__(self, db: Client | None = None) -> None:
        self._db = db

    @property
    def db(self) -> Client:
        return self._db if self._db is not None else get_firestore_client()

    def list_all(self) -> list[KBChunkDoc]:
        try:
            docs = list(
                self.db.collection(KB_CHUNKS_COLLECTION).stream(retry=None, timeout=2.0)
            )
            results: list[KBChunkDoc] = []
            for snap in docs:
                data = snap.to_dict() or {}
                data.setdefault("id", snap.id)
                data.setdefault("chunk_id", snap.id)
                results.append(KBChunkDoc.model_validate(data))
            if results:
                return results
        except GoogleAPICallError as exc:
            if get_settings().APP_ENV == "prod":
                raise DatabaseUnavailableError() from exc
            logger.warning("KBRepository Firestore unavailable in dev/test; falling back to seed.")
        except Exception as exc:
            if get_settings().APP_ENV == "prod":
                raise DatabaseUnavailableError() from exc
            logger.warning(f"KBRepository error ({type(exc).__name__}); falling back to seed.")

        if get_settings().APP_ENV != "prod":
            return _load_seed_kb()
        return []
