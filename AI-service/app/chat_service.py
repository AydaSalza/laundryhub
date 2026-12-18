import logging
from typing import Optional

from app.config import Settings, get_settings
from app.fallback import generate_faq_fallback
from app.guardrails import check_input_guardrails, validate_input, validate_output
from app.knowledge_base import KnowledgeBase, get_knowledge_base
from app.llm_gemini import (
    GeminiError,
    GeminiProvider,
    LLMProvider,
)
from app.prompts import build_system_prompt
from app.schemas import ChatResponse
from app.security import hash_message_for_log

logger = logging.getLogger("laundryhub.ai_service")


class ChatService:
    """Orkestrator utama alur chatbot: validasi, guardrail, retrieval, Gemini, dan fallback."""

    def __init__(
        self,
        settings: Optional[Settings] = None,
        kb: Optional[KnowledgeBase] = None,
        provider: Optional[LLMProvider] = None,
    ) -> None:
        self.settings = settings or get_settings()
        self.kb = kb or get_knowledge_base()
        self.provider = provider or GeminiProvider(self.settings)

    def handle_chat(self, message: str, role: str) -> ChatResponse:
        cleaned_message, normalized_role = validate_input(
            message=message,
            role=role,
            max_length=self.settings.max_message_length,
        )
        msg_hash = hash_message_for_log(cleaned_message)

        decision = check_input_guardrails(cleaned_message, normalized_role)
        if not decision.allowed:
            logger.info(
                "Guardrail memblokir pesan hash=%s role=%s reason=%s",
                msg_hash,
                normalized_role,
                decision.reason,
            )
            return ChatResponse(
                success=True,
                reply=decision.safe_reply or "Permintaan tidak dapat diproses.",
                mode="guardrail",
            )

        context_chunks = self.kb.retrieve(cleaned_message, normalized_role, top_k=4)
        system_prompt = build_system_prompt(normalized_role, context_chunks)

        try:
            raw_reply = self.provider.generate_reply(system_prompt, cleaned_message)
            is_valid, safe_reply = validate_output(raw_reply)
            if is_valid and safe_reply:
                logger.info(
                    "Chat selesai via LLM model=%s role=%s hash=%s",
                    self.settings.gemini_model,
                    normalized_role,
                    msg_hash,
                )
                return ChatResponse(success=True, reply=safe_reply, mode="llm")

            logger.warning(
                "Output LLM tidak lolos validasi keamanan; beralih ke fallback role=%s hash=%s",
                normalized_role,
                msg_hash,
            )
        except GeminiError as exc:
            logger.warning(
                "Gemini tidak tersedia (%s); beralih ke fallback role=%s hash=%s",
                type(exc).__name__,
                normalized_role,
                msg_hash,
            )
        except Exception as exc:
            logger.error(
                "Kesalahan tak terduga saat memanggil LLM (%s); beralih ke fallback role=%s hash=%s",
                type(exc).__name__,
                normalized_role,
                msg_hash,
            )

        fallback_reply = generate_faq_fallback(cleaned_message, normalized_role, self.kb)
        return ChatResponse(success=True, reply=fallback_reply, mode="fallback")
