from typing import Literal, Optional

from pydantic import BaseModel, Field


AllowedRole = Literal["customer", "employee"]
ResponseMode = Literal["llm", "fallback", "guardrail"]


class ChatRequest(BaseModel):
    """Payload permintaan chat internal dari server TanStack Start."""

    message: str = Field(..., description="Pesan pertanyaan dari pengguna.")
    role: str = Field(..., description="Peran terverifikasi: customer atau employee.")


class ChatResponse(BaseModel):
    """Respons terstruktur dari layanan AI Chatbot."""

    success: bool = True
    reply: str
    mode: ResponseMode


class HealthResponse(BaseModel):
    """Respons health check layanan tanpa membocorkan kredensial."""

    status: Literal["ok"] = "ok"
    service: str = "laundryhub-ai-service"
    model: str
    llm_configured: bool


class ErrorResponse(BaseModel):
    """Respons error standar tanpa detail internal atau stack trace."""

    success: bool = False
    error: str
    code: Optional[str] = None
