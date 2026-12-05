import asyncio
from dataclasses import dataclass, field
from typing import Any

import httpx

from app.core.config import Settings, get_settings
from app.core.logging import logger

DEFAULT_GEMINI_MODEL = "gemini-2.5-flash"
FALLBACK_GEMINI_MODELS = (
    "gemini-2.5-flash",
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.1-flash-lite",
    "gemini-flash-latest",
)


class LLMError(Exception):
    """Base exception for LLMClient errors."""


class LLMQuotaError(LLMError):
    """Raised on HTTP 429 quota exhaustion."""


class LLMUnavailableError(LLMError):
    """Raised on HTTP 503 or missing API key in dev."""


class LLMTimeoutError(LLMError):
    """Raised when Gemini request times out."""


class LLMBadRequestError(LLMError):
    """Raised on HTTP 400 from Gemini."""


@dataclass
class LLMToolCall:
    name: str
    args: dict[str, Any] = field(default_factory=dict)


@dataclass
class LLMResponse:
    text: str
    tool_calls: list[LLMToolCall] = field(default_factory=list)


def _clean_api_key(raw_key: str | None) -> str:
    cleaned = (raw_key or "").strip().strip("\"'")
    if (
        not cleaned
        or "placeholder" in cleaned.lower()
        or cleaned.lower().startswith("your_")
    ):
        return ""
    return cleaned


def _normalize_model_id(raw_model: str | None) -> str:
    cleaned = (raw_model or "").strip().strip("\"'")
    if cleaned.startswith("models/"):
        cleaned = cleaned[len("models/") :]
    deprecated_prefixes = ("gemini-1.0", "gemini-1.5")
    if (
        not cleaned
        or cleaned.startswith(deprecated_prefixes)
        or "placeholder" in cleaned.lower()
    ):
        return DEFAULT_GEMINI_MODEL
    return cleaned


def _build_gemini_contents(messages: list[dict[str, str]]) -> list[dict[str, Any]]:
    """Build valid multi-turn Gemini contents, ensuring user-first and alternating roles."""
    contents: list[dict[str, Any]] = []
    for msg in messages[-10:]:
        text = str(msg.get("content") or "").strip()
        if not text:
            continue
        raw_role = str(msg.get("role") or "user").lower()
        role = "model" if raw_role in ("assistant", "model") else "user"
        if not contents and role == "model":
            continue
        if contents and contents[-1]["role"] == role:
            contents[-1]["parts"].append({"text": text})
        else:
            contents.append({"role": role, "parts": [{"text": text}]})
    return contents


class LLMClient:
    """Single wrapper class around the Gemini API (D6, docs/ai-spec.md §2).
    Never receives user PII (name, email, phone).
    """

    def __init__(self, settings: Settings | None = None) -> None:
        self._settings = settings if settings is not None else get_settings()

    async def chat(
        self,
        messages: list[dict[str, str]],
        tools: list[dict[str, Any]] | None = None,
        system_prompt: str | None = None,
    ) -> LLMResponse:
        api_key = _clean_api_key(self._settings.GEMINI_API_KEY)
        if not api_key:
            logger.warning("Gemini chat skipped: GEMINI_API_KEY is missing or placeholder.")
            raise LLMUnavailableError("GEMINI_API_KEY is not configured.")

        primary_model = _normalize_model_id(self._settings.GEMINI_MODEL)
        candidate_models: list[str] = [primary_model]
        for fb_model in FALLBACK_GEMINI_MODELS:
            if fb_model not in candidate_models:
                candidate_models.append(fb_model)

        contents = _build_gemini_contents(messages)
        if not contents:
            return LLMResponse(text="")

        payload: dict[str, Any] = {
            "contents": contents,
            "generationConfig": {"maxOutputTokens": 1536, "temperature": 0.3},
        }
        if system_prompt:
            payload["systemInstruction"] = {"parts": [{"text": system_prompt}]}
        if tools:
            payload["tools"] = [{"functionDeclarations": tools}]

        retry_delays = (1.5, 3.0)
        resp: httpx.Response | None = None
        model_id = primary_model
        timed_out = False

        async with httpx.AsyncClient(timeout=60.0) as client:
            for idx, candidate in enumerate(candidate_models):
                model_id = candidate
                url = (
                    f"https://generativelanguage.googleapis.com/v1beta/models/"
                    f"{model_id}:generateContent?key={api_key}"
                )
                model_payload = dict(payload)
                gen_config = dict(payload["generationConfig"])
                if model_id in ("gemini-2.5-flash", "gemini-3.5-flash"):
                    gen_config["thinkingConfig"] = {"thinkingBudget": 0}
                model_payload["generationConfig"] = gen_config

                timed_out = False
                has_more_models = idx < len(candidate_models) - 1
                for attempt in range(len(retry_delays) + 1):
                    try:
                        resp = await client.post(url, json=model_payload)
                    except httpx.TimeoutException:
                        logger.warning(f"Gemini chat request timed out (model={model_id}, attempt={attempt + 1}).")
                        timed_out = True
                        resp = None
                        if attempt < 1:
                            await asyncio.sleep(0.4)
                            continue
                        break
                    except httpx.HTTPError as exc:
                        logger.warning(
                            f"Gemini chat network error (model={model_id}): {type(exc).__name__}"
                        )
                        raise LLMUnavailableError(f"Gemini network error: {exc}") from exc

                    # On 404 or 503 when fallback models remain, switch immediately without sleeping
                    if resp.status_code in (404, 503) and has_more_models:
                        break
                    if resp.status_code in (429, 503) and attempt < len(retry_delays):
                        await asyncio.sleep(retry_delays[attempt])
                        continue
                    break

                # Retry with next active fallback model on 404, 503, or timeout
                if timed_out or (resp is not None and resp.status_code in (404, 503)):
                    continue
                break

        if timed_out and resp is None:
            raise LLMTimeoutError("Gemini request timed out.")
        assert resp is not None

        if resp.status_code == 429:
            logger.warning(f"Gemini quota exhausted (HTTP 429, model={model_id}).")
            raise LLMQuotaError("Gemini quota exhausted (429).")
        if resp.status_code >= 500:
            logger.warning(
                f"Gemini service unavailable (HTTP {resp.status_code}, model={model_id})."
            )
            raise LLMUnavailableError(f"Gemini unavailable ({resp.status_code}).")
        if resp.status_code >= 400:
            err_msg = ""
            try:
                err_msg = str((resp.json().get("error") or {}).get("message") or "")[:120]
            except Exception:
                err_msg = ""
            logger.warning(
                f"Gemini bad request (HTTP {resp.status_code}, model={model_id}): {err_msg}"
            )
            raise LLMBadRequestError(f"Gemini bad request ({resp.status_code}).")

        body = resp.json()
        candidates = body.get("candidates") or []
        if not candidates:
            return LLMResponse(text="")

        parts = (candidates[0].get("content") or {}).get("parts") or []
        text_chunks: list[str] = []
        tool_calls: list[LLMToolCall] = []

        for part in parts:
            if (
                "text" in part
                and isinstance(part["text"], str)
                and not part.get("thought")
            ):
                text_chunks.append(part["text"])
            if "functionCall" in part and isinstance(part["functionCall"], dict):
                fc = part["functionCall"]
                tool_calls.append(
                    LLMToolCall(
                        name=str(fc.get("name", "")),
                        args=dict(fc.get("args") or {}),
                    )
                )

        return LLMResponse(text="\n".join(text_chunks).strip(), tool_calls=tool_calls)

    async def embed(self, text: str) -> list[float]:
        api_key = _clean_api_key(self._settings.GEMINI_API_KEY)
        if not api_key:
            raise LLMUnavailableError("GEMINI_API_KEY is not configured.")

        embed_model = (self._settings.GEMINI_EMBEDDING_MODEL or "gemini-embedding-001").strip()
        if embed_model.startswith("models/"):
            embed_model = embed_model[len("models/") :]

        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{embed_model}:embedContent?key={api_key}"
        )
        payload = {
            "model": f"models/{embed_model}",
            "content": {"parts": [{"text": text[:2000]}]},
        }
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(url, json=payload)
        except httpx.TimeoutException as exc:
            raise LLMTimeoutError("Gemini embedding timed out.") from exc
        except httpx.HTTPError as exc:
            raise LLMUnavailableError("Gemini embedding failed.") from exc

        if resp.status_code == 429:
            raise LLMQuotaError("Gemini embedding quota exhausted.")
        if resp.status_code >= 400:
            raise LLMUnavailableError(f"Gemini embedding error ({resp.status_code}).")

        values = (resp.json().get("embedding") or {}).get("values")
        if not isinstance(values, list):
            raise LLMUnavailableError("Invalid embedding response.")
        return [float(v) for v in values]


class FakeLLMClient(LLMClient):
    """Deterministic FakeLLMClient for unit/integration tests (docs/ai-spec.md §2)."""

    def __init__(
        self,
        canned_text: str = "EXAMPLE grounded response from FakeLLMClient.",
        canned_tool_calls: list[LLMToolCall] | None = None,
        raise_error: Exception | None = None,
    ) -> None:
        super().__init__(settings=get_settings())
        self.canned_text = canned_text
        self.canned_tool_calls = canned_tool_calls or []
        self.raise_error = raise_error
        self.calls: list[dict[str, Any]] = []

    async def chat(
        self,
        messages: list[dict[str, str]],
        tools: list[dict[str, Any]] | None = None,
        system_prompt: str | None = None,
    ) -> LLMResponse:
        self.calls.append(
            {"messages": messages, "tools": tools, "system_prompt": system_prompt}
        )
        if self.raise_error is not None:
            raise self.raise_error
        # On second round-trip after tool execution, return final text without looping tool calls
        if len(self.calls) > 1:
            return LLMResponse(text=self.canned_text, tool_calls=[])
        return LLMResponse(text=self.canned_text, tool_calls=list(self.canned_tool_calls))

    async def embed(self, text: str) -> list[float]:
        if self.raise_error is not None:
            raise self.raise_error
        return [0.1, 0.2, 0.3, 0.4]
