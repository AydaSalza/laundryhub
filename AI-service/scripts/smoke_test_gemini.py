"""Smoke test untuk memverifikasi koneksi API Google Gemini 3.5 Flash-Lite tanpa membocorkan API key."""

import sys
import time
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.config import get_settings
from app.llm_gemini import GeminiError, GeminiProvider


def main() -> int:
    settings = get_settings()
    api_key = (settings.gemini_api_key or "").strip()

    if not api_key:
        print("[SKIP] GEMINI_API_KEY belum diisi di AI-service/.env. Smoke test dilewati.")
        return 1

    provider = GeminiProvider(settings)
    start = time.perf_counter()
    try:
        reply = provider.generate_reply(
            system_prompt="Kamu adalah LaundryHub Assistant. Jawab maksimal 1 kalimat dalam bahasa Indonesia.",
            user_message="Halo, sebutkan nama layanan laundry ini.",
        )
        elapsed_ms = (time.perf_counter() - start) * 1000
        print(
            f"[PASS] Koneksi Gemini berhasil | model={settings.gemini_model} "
            f"| latency={elapsed_ms:.1f}ms | reply_length={len(reply)}"
        )
        return 0
    except GeminiError as exc:
        print(f"[FAIL] Koneksi Gemini gagal ({type(exc).__name__}): {exc}")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
