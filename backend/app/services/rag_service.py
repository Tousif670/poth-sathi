import json
import math
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

from app.core.llm_client import LLMToolCall
from app.models.chat import ChatResponse, ChatSource
from app.models.kb import KBChunkDoc
from app.repositories.kb_repository import KBRepository

SEED_KB_PATH = Path(__file__).resolve().parent.parent.parent.parent / "seed" / "kb_chunks.json"

AI_REST_MESSAGE_BN = "আমাদের AI সহকারী এখন বিশ্রামে আছে। নিচের তথ্যগুলো দেখুন।"
AI_REST_MESSAGE_EN = "Our AI assistant is resting. See the verified travel information below."

GROUNDED_HEADER_BN = "স্থানীয় ডাটাবেস থেকে যাচাইকৃত ভ্রমণ তথ্য:"
GROUNDED_HEADER_EN = "Verified travel information from local database:"

_BN_TO_EN_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")


def _extract_budget_bdt(query: str) -> int | None:
    normalized = query.translate(_BN_TO_EN_DIGITS).replace(",", "")
    matches = [int(n) for n in re.findall(r"\b(\d{3,5})\b", normalized) if 500 <= int(n) <= 50000]
    return matches[0] if matches else None


def _extract_locations(query: str) -> list[str]:
    q = query.lower()
    locs: list[tuple[int, str]] = []
    aliases = [
        ("kolatoli_town", ["kolatoli road", "কলাতলী রোড"]),
        ("kolatoli", ["kolatoli", "কলাতলী", "কলাতলি"]),
        ("sugandha", ["sugandha", "সুগন্ধা"]),
        ("laboni", ["laboni", "লাবণী", "লাবনী"]),
        ("marine_drive", ["marine drive", "marin drive", "মেরিন ড্রাইভ"]),
        ("inani", ["inani", "ইনানী", "ইনানি"]),
        ("himchari", ["himchari", "হিমছড়ি", "হিমছড়ি"]),
        ("dolphin_mor", ["dolphin mor", "dolphin more", "ডলফিন মোড়", "ডলফিন মোড়"]),
        ("jhilongja", ["jhilongja", "ঝিলংজা"]),
        ("teknaf_road", ["teknaf", "টেকনাফ"]),
        ("ukhia", ["ukhia", "উখিয়া", "উখিয়া"]),
    ]
    for canonical, tokens in aliases:
        positions = [q.find(tok) for tok in tokens if q.find(tok) != -1]
        if positions:
            pos = min(positions)
            # Avoid matching kolatoli if kolatoli_town matched at the same position
            if canonical == "kolatoli" and any(p == pos and c == "kolatoli_town" for p, c in locs):
                continue
            locs.append((pos, canonical))
    locs.sort(key=lambda x: x[0])
    return [loc for _, loc in locs]


def _extract_vehicle_mode(query: str) -> str | None:
    q = query.lower()
    if any(k in q for k in ["tomtom", "টমটম", "easybike", "ইজিবাইক", "ইজি বাইক"]):
        return "tomtom"
    if any(k in q for k in ["cng", "সিএনজি", "auto", "অটো"]):
        return "cng"
    if any(k in q for k in ["rickshaw", "রিকশা", "রিক্সা"]):
        return "rickshaw"
    return None


@dataclass
class RAGChunkMatch:
    chunk_id: str
    category: str
    text: str
    source: str
    is_verified: bool
    relevance_score: float


def _cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b, strict=False))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


_KB_STOPWORDS = {
    "cox",
    "coxs",
    "bazar",
    "কক্সবাজার",
    "কক্সবাজারে",
    "কক্সবাজারের",
    "the",
    "and",
    "for",
    "what",
    "where",
    "how",
    "about",
    "location",
    "locations",
    "লোকেশন",
    "কোথায়",
    "কোথায়",
}


def _tokenize(text: str) -> list[str]:
    raw_tokens = [tok for tok in re.split(r"[\s,।?!.;:()\"'’]+", text.lower()) if len(tok) >= 2]
    return [tok for tok in raw_tokens if tok not in _KB_STOPWORDS]


class RAGService:
    """In-memory RAG index built from kb_chunks with vector cosine similarity,
    keyword matching fallback, and keyword intent router (D6, D7, docs/ai-spec.md §7 & §11).
    """

    def __init__(
        self,
        kb_repository: KBRepository | None = None,
        initial_chunks: list[KBChunkDoc] | None = None,
    ) -> None:
        self._repo = kb_repository
        self._chunks: list[KBChunkDoc] = initial_chunks if initial_chunks is not None else []
        if not self._chunks:
            self.rebuild_index()

    def rebuild_index(self) -> int:
        if self._repo is not None:
            try:
                loaded = self._repo.list_all()
                if loaded:
                    self._chunks = loaded
                    return len(self._chunks)
            except Exception:
                pass

        if SEED_KB_PATH.exists():
            raw = json.loads(SEED_KB_PATH.read_text(encoding="utf-8"))
            self._chunks = [KBChunkDoc.model_validate(item) for item in raw]
        return len(self._chunks)

    def search(
        self,
        query: str,
        lang: Literal["bn", "en"] = "bn",
        query_embedding: list[float] | None = None,
        top_k: int = 3,
        threshold: float = 0.65,
    ) -> list[RAGChunkMatch]:
        if not self._chunks:
            self.rebuild_index()

        results: list[RAGChunkMatch] = []

        # 1. Vector cosine similarity search when embeddings are present
        if query_embedding:
            for chunk in self._chunks:
                if chunk.embedding:
                    sim = _cosine_similarity(query_embedding, chunk.embedding)
                    if sim >= threshold:
                        text_str = chunk.text.bn if lang == "bn" else chunk.text.en
                        results.append(
                            RAGChunkMatch(
                                chunk_id=chunk.chunk_id or chunk.id,
                                category=chunk.category,
                                text=text_str,
                                source=chunk.source,
                                is_verified=chunk.is_verified,
                                relevance_score=round(sim, 3),
                            )
                        )
            if results:
                results.sort(key=lambda m: m.relevance_score, reverse=True)
                return results[:top_k]

        # 2. Keyword matching fallback over chunk text and category
        query_tokens = _tokenize(query)
        if not query_tokens:
            return []

        for chunk in self._chunks:
            haystack = f"{chunk.text.bn} {chunk.text.en} {chunk.category}".lower()
            hits = sum(1 for tok in query_tokens if tok in haystack)
            if hits > 0:
                score = min(1.0, 0.65 + (hits / max(len(query_tokens), 1)) * 0.35)
                text_str = chunk.text.bn if lang == "bn" else chunk.text.en
                results.append(
                    RAGChunkMatch(
                        chunk_id=chunk.chunk_id or chunk.id,
                        category=chunk.category,
                        text=text_str,
                        source=chunk.source,
                        is_verified=chunk.is_verified,
                        relevance_score=round(score, 3),
                    )
                )

        results.sort(key=lambda m: m.relevance_score, reverse=True)
        return results[:top_k]

    def route_keyword_intent(self, query: str) -> list[LLMToolCall]:
        """Simple keyword intent router for fallback when Gemini fails or quota is exhausted."""
        q = query.lower()
        calls: list[LLMToolCall] = []

        locs = _extract_locations(query)
        primary_zones = [
            loc
            for loc in locs
            if loc
            in (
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
            )
        ]
        area: str | None = primary_zones[0] if primary_zones else None

        is_fare = any(
            k in q
            for k in [
                "fare",
                "ভাড়া",
                "ভাড়া",
                "cng",
                "সিএনজি",
                "tomtom",
                "টমটম",
                "রিকশা",
                "rickshaw",
                "ইজিবাইক",
            ]
        )
        is_hotel = any(
            k in q for k in ["hotel", "হোটেল", "resort", "রিসোর্ট", "রুম", "room", "থাকার"]
        )
        is_location_query = any(
            k in q
            for k in [
                "location",
                "locations",
                "লোকেশন",
                "কোথায়",
                "কোথায়",
                "where",
                "ঠিকানা",
                "address",
                "দূরত্ব",
                "distance",
                "map",
                "ম্যাপ",
                "মানচিত্র",
                "nearby",
                "কাছের",
                "কাছাকাছি",
                "আশেপাশে",
                "স্থান",
                "জায়গা",
                "জায়গা",
                "places",
            ]
        )
        is_nearby = is_location_query or any(
            k in q
            for k in [
                "hospital",
                "হাসপাতাল",
                "pharmacy",
                "ফার্মেসি",
                "atm",
                "এটিএম",
                "police",
                "পুলিশ",
                "mosque",
                "মসজিদ",
            ]
        )
        is_beach = not is_location_query and any(
            k in q
            for k in [
                "flag",
                "পতাকা",
                "beach",
                "বিচ",
                "বীচ",
                "সৈকত",
                "সমুদ্র",
                "সাঁতার",
                "swim",
                "অবস্থা",
                "status",
                "নিরাপদ",
                "safe",
            ]
        )

        if is_fare:
            origin = locs[0] if len(locs) >= 1 else (area or "kolatoli")
            if len(locs) >= 2:
                destination = locs[1]
            else:
                destination = "laboni" if origin != "laboni" else "kolatoli"
            mode = _extract_vehicle_mode(query)
            fare_args: dict[str, Any] = {"origin": origin, "destination": destination}
            if mode:
                fare_args["mode"] = mode
            calls.append(LLMToolCall(name="calculate_fare", args=fare_args))
        elif is_hotel:
            args: dict[str, Any] = {}
            if area:
                args["area"] = area
            budget = _extract_budget_bdt(query)
            if budget is not None:
                args["max_price_bdt"] = budget
            amenities: list[str] = []
            if "wifi" in q or "ওয়াইফাই" in q or "ওয়াইফাই" in q:
                amenities.append("wifi")
            if "pool" in q or "পুল" in q or "সুইমিং" in q:
                amenities.append("swimming_pool")
            if "ac" in q or "এসি" in q:
                amenities.append("ac")
            if "sea view" in q or "seaview" in q or "সি ভিউ" in q or "সি-ভিউ" in q:
                amenities.append("sea_view")
            if "breakfast" in q or "নাস্তা" in q or "ব্রেকফাস্ট" in q:
                amenities.append("breakfast_included")
            if "parking" in q or "পার্কিং" in q:
                amenities.append("parking")
            if amenities:
                args["amenities"] = amenities
            calls.append(LLMToolCall(name="search_hotels", args=args))
        elif is_nearby:
            cat = "all"
            if "hospital" in q or "হাসপাতাল" in q:
                cat = "hospital"
            elif "pharmacy" in q or "ফার্মেসি" in q:
                cat = "pharmacy"
            elif "atm" in q or "এটিএম" in q:
                cat = "atm"
            elif "police" in q or "পুলিশ" in q:
                cat = "police"
            elif "mosque" in q or "মসজিদ" in q:
                cat = "mosque"
            calls.append(LLMToolCall(name="find_nearby", args={"category": cat}))
        elif is_beach:
            args = {"zone": area} if area else {}
            calls.append(LLMToolCall(name="get_beach_status", args=args))

        return calls

    def fallback_answer(
        self,
        query: str,
        lang: Literal["bn", "en"] = "bn",
        session_id: str | None = None,
        tool_executor: Any | None = None,
        quota_exhausted: bool = False,
    ) -> ChatResponse:
        """Execute Fallback Chain (docs/ai-spec.md §11):
        1. Keyword intent router -> Service tool call
        2. RAG chunk search
        3. Polite 'AI is resting' message when quota exhausted or no grounded data found
        """
        cards = []
        sources: list[ChatSource] = []
        tool_names: list[str] = []
        lines: list[str] = []

        # Step 1: Keyword intent router
        intent_calls = self.route_keyword_intent(query)
        if intent_calls and tool_executor is not None:
            exec_res = tool_executor.execute_all(intent_calls, lang=lang)
            cards.extend(exec_res.cards)
            sources.extend(exec_res.sources)
            tool_names.extend(exec_res.tool_names)
            lines.extend(exec_res.summary_lines)

        # Step 2: RAG search over kb_chunks (only if no specific tool cards matched)
        if not cards:
            kb_matches = self.search(query=query, lang=lang, top_k=2)
            for m in kb_matches:
                lines.append(m.text)
                sources.append(
                    ChatSource(
                        label=f"Knowledge Base ({m.category})",
                        source_id=f"kb_chunks/{m.chunk_id}",
                        is_verified=m.is_verified,
                    )
                )

        has_grounded_data = bool(cards or lines)
        is_resting = True if quota_exhausted else not has_grounded_data

        if is_resting:
            rest_header = AI_REST_MESSAGE_BN if lang == "bn" else AI_REST_MESSAGE_EN
            combined = f"{rest_header}\n\n" + "\n".join(lines[:3]) if lines else rest_header
            severity: Literal["info", "warning", "error"] = "warning"
        else:
            header = GROUNDED_HEADER_BN if lang == "bn" else GROUNDED_HEADER_EN
            combined = f"{header}\n\n" + "\n".join(lines[:4])
            severity = "info"

        return ChatResponse(
            answer_text=combined,
            language=lang,
            session_id=session_id,
            cards=cards,
            sources=sources,
            severity=severity,
            tool_calls_used=tool_names,
            fallback_used=True,
            safety_triggered=False,
            is_ai_resting=is_resting,
        )


global_rag_service = RAGService()
