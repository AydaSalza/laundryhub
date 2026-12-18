from functools import lru_cache
from pathlib import Path
from typing import Optional

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BASE_DIR / ".env"
DEFAULT_KB_DIR = BASE_DIR / "knowledge_base"


class Settings(BaseSettings):
    """Konfigurasi layanan AI Chatbot LaundryHub yang dimuat dari environment."""

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    gemini_api_key: Optional[str] = Field(default=None, alias="GEMINI_API_KEY")
    gemini_model: str = Field(default="gemini-3.5-flash-lite", alias="GEMINI_MODEL")
    gemini_temperature: float = Field(default=0.2, ge=0.0, le=1.0, alias="GEMINI_TEMPERATURE")
    gemini_max_output_tokens: int = Field(
        default=512, ge=64, le=4096, alias="GEMINI_MAX_OUTPUT_TOKENS"
    )
    gemini_timeout_seconds: float = Field(
        default=15.0, ge=1.0, le=60.0, alias="GEMINI_TIMEOUT_SECONDS"
    )

    ai_service_token: Optional[str] = Field(default=None, alias="AI_SERVICE_TOKEN")
    ai_host: str = Field(default="127.0.0.1", alias="AI_HOST")
    ai_port: int = Field(default=8001, ge=1, le=65535, alias="AI_PORT")

    max_message_length: int = Field(default=1000, ge=50, le=5000, alias="MAX_MESSAGE_LENGTH")
    rate_limit_max_requests: int = Field(
        default=30, ge=1, le=1000, alias="RATE_LIMIT_MAX_REQUESTS"
    )
    rate_limit_window_seconds: int = Field(
        default=60, ge=1, le=3600, alias="RATE_LIMIT_WINDOW_SECONDS"
    )
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")

    @field_validator("gemini_model")
    @classmethod
    def validate_gemini_model(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            return "gemini-3.5-flash-lite"
        return cleaned


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Mengembalikan instance Settings yang di-cache."""
    return Settings()
