from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from typing import Protocol

from app.config import Settings


class GeminiError(Exception):
    """Base error untuk integrasi Gemini."""


class GeminiUnavailableError(GeminiError):
    """Gemini tidak dikonfigurasi atau gagal dihubungi."""


class GeminiTimeoutError(GeminiError):
    """Permintaan ke Gemini melewati batas waktu."""


class GeminiResponseError(GeminiError):
    """Respons Gemini kosong atau tidak valid."""


class LLMProvider(Protocol):
    """Antarmuka provider LLM agar mudah di-mock pada pengujian."""

    def generate_reply(self, system_prompt: str, user_message: str) -> str:
        ...


class GeminiProvider:
    """Provider resmi Google Gemini menggunakan SDK google-genai."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def generate_reply(self, system_prompt: str, user_message: str) -> str:
        api_key = (self.settings.gemini_api_key or "").strip()
        if not api_key:
            raise GeminiUnavailableError("GEMINI_API_KEY belum dikonfigurasi.")

        try:
            from google import genai
            from google.genai import types
        except ImportError as exc:
            raise GeminiUnavailableError("SDK google-genai belum terpasang.") from exc

        timeout_ms = max(1000, int(self.settings.gemini_timeout_seconds * 1000))
        client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=timeout_ms),
        )
        config = types.GenerateContentConfig(
            system_instruction=system_prompt,
            temperature=self.settings.gemini_temperature,
            max_output_tokens=self.settings.gemini_max_output_tokens,
        )

        def _call() -> str:
            response = client.models.generate_content(
                model=self.settings.gemini_model,
                contents=user_message,
                config=config,
            )
            text = getattr(response, "text", None)
            if not isinstance(text, str) or not text.strip():
                raise GeminiResponseError("Respons Gemini kosong atau tidak valid.")
            return text.strip()

        with ThreadPoolExecutor(max_workers=1) as executor:
            future = executor.submit(_call)
            try:
                return future.result(timeout=self.settings.gemini_timeout_seconds)
            except FuturesTimeoutError as exc:
                raise GeminiTimeoutError("Permintaan ke Gemini melewati batas waktu.") from exc
            except TimeoutError as exc:
                raise GeminiTimeoutError("Permintaan ke Gemini melewati batas waktu.") from exc
            except GeminiError:
                raise
            except Exception as exc:
                msg = str(exc).lower()
                if "timeout" in msg or "timed out" in msg or "deadline" in msg:
                    raise GeminiTimeoutError("Permintaan ke Gemini melewati batas waktu.") from exc
                raise GeminiUnavailableError("Layanan Gemini tidak dapat dihubungi saat ini.") from exc
