import logging
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.chat_service import ChatService
from app.config import get_settings
from app.schemas import ChatRequest, ChatResponse, ErrorResponse, HealthResponse
from app.security import configure_logging, enforce_rate_limit, verify_service_token

settings = get_settings()
configure_logging(settings.log_level)
logger = logging.getLogger("laundryhub.ai_service")

app = FastAPI(
    title="LaundryHub AI Chatbot Service",
    description=(
        "Layanan FastAPI independen untuk LaundryHub Assistant (Klinik Laundry) "
        "menggunakan Google Gemini 3.5 Flash-Lite dengan guardrails dan fallback FAQ lokal."
    ),
    version="1.0.0",
)

_chat_service: Optional[ChatService] = None


def get_chat_service() -> ChatService:
    global _chat_service
    if _chat_service is None:
        _chat_service = ChatService(settings=get_settings())
    return _chat_service


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, __: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_400_BAD_REQUEST,
        content=ErrorResponse(
            success=False,
            error="Format permintaan tidak valid. Pastikan field 'message' dan 'role' terisi dengan benar.",
            code="INVALID_REQUEST",
        ).model_dump(),
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(_: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content=ErrorResponse(
            success=False,
            error=str(exc.detail),
            code="HTTP_ERROR",
        ).model_dump(),
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    logger.error("Unhandled exception pada AI service: %s", type(exc).__name__)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=ErrorResponse(
            success=False,
            error="Terjadi kesalahan internal pada layanan AI.",
            code="INTERNAL_ERROR",
        ).model_dump(),
    )


@app.get(
    "/health",
    response_model=HealthResponse,
    summary="Cek ketersediaan layanan AI",
    tags=["Health"],
)
def health_check() -> HealthResponse:
    """Melaporkan status layanan AI tanpa memanggil LLM atau membocorkan kredensial."""
    current = get_settings()
    return HealthResponse(
        status="ok",
        service="laundryhub-ai-service",
        model=current.gemini_model,
        llm_configured=bool((current.gemini_api_key or "").strip()),
    )


@app.post(
    "/chat",
    response_model=ChatResponse,
    responses={
        400: {"model": ErrorResponse},
        401: {"model": ErrorResponse},
        429: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
    },
    summary="Kirim pesan ke LaundryHub Assistant",
    tags=["Chat"],
    dependencies=[Depends(verify_service_token), Depends(enforce_rate_limit)],
)
def chat_endpoint(
    payload: ChatRequest,
    service: ChatService = Depends(get_chat_service),
) -> ChatResponse:
    """Memproses pesan pengguna berdasarkan peran terverifikasi dari server TanStack."""
    try:
        return service.handle_chat(message=payload.message, role=payload.role)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
