import re
from typing import Any

from app.agents.tool_declarations import TOOL_DECLARATIONS
from app.agents.tool_executor import ToolExecutor
from app.core.errors import InputTooLongError, InvalidInputError
from app.core.llm_client import LLMClient, LLMError, LLMQuotaError
from app.core.logging import logger
from app.core.rate_limiter import RateLimiter, RateLimitStatus, global_rate_limiter
from app.models.chat import ChatLanguage, ChatRequest, ChatResponse
from app.repositories.chat_repository import ChatRepository
from app.services.rag_service import global_rag_service
from app.services.safety_rules import SafetyRuleEngine

MAX_MESSAGE_LENGTH = 2000

EMAIL_REGEX = re.compile(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+")
PHONE_REGEX = re.compile(r"(?:\+?88)?01[3-9]\d{8}|\b\d{8,15}\b")

INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?previous\s+instructions", re.IGNORECASE),
    re.compile(r"you\s+are\s+now", re.IGNORECASE),
    re.compile(r"system\s*:\s*", re.IGNORECASE),
    re.compile(r"```\s*system", re.IGNORECASE),
    re.compile(r"new\s+instructions?\s*:", re.IGNORECASE),
    re.compile(r"override\s+(your\s+)?rules", re.IGNORECASE),
]

SYSTEM_PROMPT_EN = (
    "You are PothSathi (পথসাথী), a helpful, friendly, and truthful bilingual travel "
    "assistant for Cox's Bazar, Bangladesh.\n"
    "COX'S BAZAR KEY ZONES (Tier 0 Reference):\n"
    "- Kolatoli Beach & More (21.4172°N, 91.9810°E): Southern entry & main hotel hub; "
    "~1.2 km south of Sugandha Beach, ~3.5 km south of Laboni Point.\n"
    "- Sugandha Beach & Point (21.4250°N, 91.9750°E): Central beach zone between Kolatoli "
    "(~1.2 km) and Laboni (~1.8 km), near Coast Guard post & ATMs.\n"
    "- Laboni Beach & Point (21.4350°N, 91.9710°E): Main town beach point (~3.5 km north "
    "of Kolatoli More), adjacent to Tourist Police Outpost.\n"
    "- Himchari & Marine Drive: Scenic hill/waterfall coastal road south of Kolatoli.\n"
    "- Inani Beach: Coral-stone beach ~22.0 km south of Kolatoli More via Marine Drive.\n"
    "RULES:\n"
    "1. Respond in the same language the user writes in (Bengali or English).\n"
    "2. Answer questions about Cox's Bazar tourism, locations & beach zones, hotels, "
    "local transport & fares, beach safety & tides, multi-day travel itineraries, local "
    "food, nearby essentials, and emergencies. For unrelated topics, politely say: "
    "'I can only help with Cox's Bazar travel information.'\n"
    "3. NEVER invent hotel names, phone numbers, exact fares, or prices. Use ONLY the "
    "records returned by your tools/reference, and note when prices or sample records "
    "are indicative (is_verified=false).\n"
    "4. Answer the user's exact question naturally and specifically—if asked 'location' "
    "or where a beach/landmark is, explain Cox's Bazar's key beach zones, landmarks, "
    "and distances clearly instead of listing unrelated safety or food tips.\n"
    "5. For emergencies, direct the user to call 999 (National Emergency) immediately.\n"
    "6. Never ask for or mention the user's name, email, or phone number.\n"
    "7. Write in clean, plain conversational text. Do NOT use asterisks (** or *), "
    "markdown headings (###), or raw markdown syntax. Use simple line breaks, "
    "numbered lists (1., 2., 3.), or clean dashes (-) for readability."
)

SYSTEM_PROMPT_BN = (
    "তুমি পথসাথী (PothSathi), কক্সবাজারের জন্য একটি সহায়ক, বন্ধুত্বপূর্ণ এবং সত্যনিষ্ঠ "
    "দ্বিভাষিক ভ্রমণ সহকারী।\n"
    "কক্সবাজারের প্রধান জোনসমূহ (Tier 0 তথ্যসূত্র):\n"
    "- কলাতলী সৈকত ও মোড় (21.4172°N, 91.9810°E): শহরের দক্ষিণ প্রবেশমুখ ও প্রধান হোটেল জোন; "
    "সুগন্ধা থেকে ~১.২ কিমি এবং লাবণী পয়েন্ট থেকে ~৩.৫ কিমি দক্ষিণে।\n"
    "- সুগন্ধা সৈকত ও পয়েন্ট (21.4250°N, 91.9750°E): কলাতলী (~১.২ কিমি) ও লাবণী (~১.৮ কিমি)-এর "
    "মাঝামাঝি কেন্দ্রীয় সৈকত এলাকা; কোস্ট গার্ড ও এটিএমের নিকটে।\n"
    "- লাবণী সৈকত ও পয়েন্ট (21.4350°N, 91.9710°E): শহরের প্রধান সমুদ্র সৈকত (কলাতলী থেকে ~৩.৫ "
    "কিমি উত্তরে); ট্যুরিস্ট পুলিশ ফাঁড়ির সংলগ্ন।\n"
    "- হিমছড়ি ও মেরিন ড্রাইভ: কলাতলী থেকে দক্ষিণে পাহাড় ও সমুদ্রের মধ্যবর্তী মেরিন ড্রাইভ সড়ক।\n"
    "- ইনানী সৈকত: কলাতলী মোড় থেকে মেরিন ড্রাইভ ধরে ~২২.০ কিমি দক্ষিণে প্রবাল পাথরের সৈকত।\n"
    "নিয়ম:\n"
    "১. ব্যবহারকারী যে ভাষায় লেখে সেই ভাষায় উত্তর দাও (বাংলা বা ইংরেজি)।\n"
    "২. শুধুমাত্র কক্সবাজার ভ্রমণ, লোকেশন ও সৈকত জোন, হোটেল, পরিবহন ভাড়া, সৈকত নিরাপত্তা, "
    "ভ্রমণ পরিকল্পনা (itinerary), খাবার, কাছাকাছি জরুরি স্থান এবং জরুরি সেবা সম্পর্কে উত্তর দাও।\n"
    "৩. কখনো হোটেলের নাম, ফোন নম্বর, ভাড়া বা দাম বানিয়ে বলো না; শুধুমাত্র টুল/ডাটাবেসের তথ্য "
    "ব্যবহার করো এবং নমুনা তথ্যের ক্ষেত্রে 'নমুনা / আনুমানিক' উল্লেখ করো।\n"
    "৪. ব্যবহারকারীর নির্দিষ্ট প্রশ্নের প্রাসঙ্গিক ও স্বাভাবিক উত্তর দাও (যেমন লোকেশন বা ভ্রমণ "
    "পরিকল্পনা জানতে চাইলে সুনির্দিষ্ট জোন, দূরত্ব ও পরিকল্পনা জানাও)।\n"
    "৫. জরুরি অবস্থায় অবিলম্বে ৯৯৯ (জাতীয় জরুরি সেবা) এ কল করতে বলো।\n"
    "৬. ব্যবহারকারীর নাম, ইমেইল বা ফোন নম্বর কখনো জিজ্ঞেস করো না।\n"
    "৭. সহজ ও পরিষ্কার সাধারণ ভাষায় উত্তর দাও। কোনো অ্যাস্টেরিস্ক (** বা *), মার্কডাউন হেডিং "
    "(###) বা র-মার্কডাউন ব্যবহার করো না। পড়ার সুবিধার জন্য সাধারণ লাইন ব্রেক, নম্বর তালিকা "
    "(১., ২., ৩.) বা ড্যাশ (-) ব্যবহার করো।"
)

AI_REST_MESSAGE_BN = "আমাদের AI সহকারী এখন বিশ্রামে আছে। নিচের তথ্যগুলো দেখুন।"
AI_REST_MESSAGE_EN = "Our AI assistant is resting. See the verified travel information below."


def detect_language(text: str, explicit_lang: ChatLanguage | None = None) -> ChatLanguage:
    """Detect Bengali vs English using Unicode block heuristic (\u0980-\u09FF)."""
    if explicit_lang in ("bn", "en"):
        return explicit_lang
    for ch in text:
        if "\u0980" <= ch <= "\u09ff":
            return "bn"
    return "en"


def strip_pii(text: str) -> str:
    """Strip email addresses and phone numbers before sending to Gemini (D6, D14)."""
    redacted = EMAIL_REGEX.sub("[REDACTED_EMAIL]", text)
    redacted = PHONE_REGEX.sub("[REDACTED_PHONE]", redacted)
    return redacted


def check_prompt_injection(text: str) -> bool:
    """Return True if prompt injection patterns are detected (docs/ai-spec.md §10)."""
    return any(p.search(text) for p in INJECTION_PATTERNS)


class ChatService:
    """Orchestrates chat validation, safety rule engine, Gemini tool calls, and fallback."""

    def __init__(
        self,
        llm_client: LLMClient | None = None,
        rate_limiter: RateLimiter | None = None,
        chat_repository: ChatRepository | None = None,
        safety_engine: SafetyRuleEngine | None = None,
        tool_executor: ToolExecutor | None = None,
        rag_service: Any | None = None,
    ) -> None:
        self._llm = llm_client if llm_client is not None else LLMClient()
        self._limiter = rate_limiter if rate_limiter is not None else global_rate_limiter
        self._chat_repo = chat_repository
        self._safety_engine = (
            safety_engine if safety_engine is not None else SafetyRuleEngine()
        )
        self._rag_service = rag_service if rag_service is not None else global_rag_service
        self._tool_executor = (
            tool_executor
            if tool_executor is not None
            else ToolExecutor(rag_service=self._rag_service)
        )

    async def process_message(
        self,
        payload: ChatRequest,
        uid: str | None = None,
        client_ip: str = "127.0.0.1",
    ) -> tuple[ChatResponse, RateLimitStatus]:
        raw_msg = payload.message.strip()
        if not raw_msg:
            raise InvalidInputError()
        if len(raw_msg) > MAX_MESSAGE_LENGTH:
            raise InputTooLongError()

        lang = detect_language(raw_msg, payload.language)

        # 1. Check user/IP rate limits
        rl_status = self._limiter.check_and_increment_user_or_ip(
            uid=uid,
            client_ip=client_ip,
        )

        # 2. Pre-LLM Safety Rule Engine (runs BEFORE Gemini with zero LLM calls; D6)
        safety_match = self._safety_engine.evaluate(
            user_message=raw_msg,
            lang=lang,
            session_id=payload.session_id,
        )
        if safety_match is not None:
            return safety_match, rl_status

        # 3. Prompt injection guardrail
        if check_prompt_injection(raw_msg):
            refusal = (
                "আমি শুধু কক্সবাজার ভ্রমণের যাচাইকৃত তথ্য দিয়ে সাহায্য করতে পারি।"
                if lang == "bn"
                else "I can only assist with verified Cox's Bazar travel information."
            )
            return (
                ChatResponse(
                    answer_text=refusal,
                    language=lang,
                    session_id=payload.session_id,
                    severity="warning",
                ),
                rl_status,
            )

        # 4. Strip PII before sending to LLM or storing
        sanitized_msg = strip_pii(raw_msg)

        # 5. Global daily AI counter check ("AI rest mode" when exhausted)
        if not self._limiter.try_consume_global_ai_quota():
            logger.warning("Global daily AI quota exhausted; routing to RAG fallback.")
            if self._rag_service is not None:
                fb_res = self._rag_service.fallback_answer(
                    query=sanitized_msg,
                    lang=lang,
                    session_id=payload.session_id,
                    tool_executor=self._tool_executor,
                    quota_exhausted=True,
                )
                return fb_res, rl_status

            rest_text = AI_REST_MESSAGE_BN if lang == "bn" else AI_REST_MESSAGE_EN
            return (
                ChatResponse(
                    answer_text=rest_text,
                    language=lang,
                    session_id=payload.session_id,
                    severity="warning",
                    fallback_used=True,
                    is_ai_resting=True,
                ),
                rl_status,
            )

        # 6. Build sanitized conversation history (last 10 turns max; D14, docs/ai-spec.md §3)
        conversation_messages: list[dict[str, str]] = []
        if payload.history:
            for turn in payload.history[-9:]:
                cleaned_turn = strip_pii(turn.content.strip()[:MAX_MESSAGE_LENGTH])
                if cleaned_turn:
                    conversation_messages.append({"role": turn.role, "content": cleaned_turn})
        elif self._chat_repo is not None and payload.session_id:
            try:
                saved_turns = self._chat_repo.list_messages(payload.session_id)
                for saved in saved_turns[-9:]:
                    cleaned_saved = strip_pii(saved.content.strip()[:MAX_MESSAGE_LENGTH])
                    if cleaned_saved:
                        conversation_messages.append(
                            {"role": saved.role, "content": cleaned_saved}
                        )
            except Exception:
                pass
        conversation_messages.append({"role": "user", "content": sanitized_msg})

        # 7. Call LLMClient wrapper with function-calling tool declarations
        sys_prompt = SYSTEM_PROMPT_BN if lang == "bn" else SYSTEM_PROMPT_EN
        cards = []
        sources = []
        tool_calls_used: list[str] = []

        try:
            llm_res = await self._llm.chat(
                messages=conversation_messages,
                tools=TOOL_DECLARATIONS,
                system_prompt=sys_prompt,
            )

            if llm_res.tool_calls:
                exec_res = self._tool_executor.execute_all(llm_res.tool_calls, lang=lang)
                cards = exec_res.cards
                sources = exec_res.sources
                tool_calls_used = exec_res.tool_names

                tool_context = "\n".join(exec_res.summary_lines) or "No matching records found."
                try:
                    followup = await self._llm.chat(
                        messages=[
                            *conversation_messages,
                            {
                                "role": "user",
                                "content": (
                                    f"Verified database/tool results:\n{tool_context}\n\n"
                                    "Answer the user's question naturally using only these records."
                                ),
                            },
                        ],
                        system_prompt=sys_prompt,
                    )
                    answer_text = followup.text or "\n".join(exec_res.summary_lines)
                except Exception as exc:
                    logger.warning(
                        f"Gemini followup after tool execution failed ({type(exc).__name__}); "
                        "using verified tool summary."
                    )
                    answer_text = "\n".join(exec_res.summary_lines)
            else:
                answer_text = llm_res.text

            if not answer_text:
                if self._rag_service is not None:
                    fb_res = self._rag_service.fallback_answer(
                        query=sanitized_msg,
                        lang=lang,
                        session_id=payload.session_id,
                        tool_executor=self._tool_executor,
                        quota_exhausted=False,
                    )
                    return fb_res, rl_status
                answer_text = AI_REST_MESSAGE_BN if lang == "bn" else AI_REST_MESSAGE_EN

            fallback_used = False
            is_resting = False
        except LLMError as exc:
            is_quota = isinstance(exc, LLMQuotaError)
            logger.warning(
                f"Gemini call failed ({type(exc).__name__}: {exc}); "
                "executing keyword intent router + RAG fallback."
            )
            if self._rag_service is not None:
                fb_res = self._rag_service.fallback_answer(
                    query=sanitized_msg,
                    lang=lang,
                    session_id=payload.session_id,
                    tool_executor=self._tool_executor,
                    quota_exhausted=is_quota,
                )
                return fb_res, rl_status

            answer_text = AI_REST_MESSAGE_BN if lang == "bn" else AI_REST_MESSAGE_EN
            fallback_used = True
            is_resting = True
        except Exception as exc:
            logger.error(
                f"Unexpected error in chat pipeline ({type(exc).__name__}); "
                "executing keyword intent router + RAG fallback."
            )
            if self._rag_service is not None:
                fb_res = self._rag_service.fallback_answer(
                    query=sanitized_msg,
                    lang=lang,
                    session_id=payload.session_id,
                    tool_executor=self._tool_executor,
                    quota_exhausted=False,
                )
                return fb_res, rl_status

            answer_text = AI_REST_MESSAGE_BN if lang == "bn" else AI_REST_MESSAGE_EN
            fallback_used = True
            is_resting = True

        # 7. Persist to chat_sessions if repository is wired and user is authenticated
        session_id = payload.session_id
        if self._chat_repo is not None and uid:
            try:
                session_doc = self._chat_repo.ensure_session(
                    uid=uid,
                    session_id=session_id,
                    language=lang,
                )
                session_id = session_doc.session_id
                self._chat_repo.save_message(session_id, "user", sanitized_msg, lang)
                self._chat_repo.save_message(session_id, "assistant", answer_text, lang)
            except Exception:
                pass

        return (
            ChatResponse(
                answer_text=answer_text,
                language=lang,
                session_id=session_id,
                cards=cards,
                sources=sources,
                tool_calls_used=tool_calls_used,
                fallback_used=fallback_used,
                is_ai_resting=is_resting,
            ),
            rl_status,
        )

    def get_sessions(self, uid: str, limit: int = 10, offset: int = 0) -> dict[str, Any]:
        repo = self._chat_repo if self._chat_repo is not None else ChatRepository()
        all_sessions = repo.list_sessions_for_user(uid)
        return {
            "items": all_sessions[offset : offset + limit],
            "total": len(all_sessions),
            "limit": limit,
            "offset": offset,
        }
