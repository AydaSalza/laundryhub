import hashlib
import hmac
import logging
import threading
import time
from collections import defaultdict, deque
from typing import Deque, Dict, Optional

from fastapi import Header, HTTPException, Request, status

from app.config import get_settings

logger = logging.getLogger("laundryhub.ai_service")


def configure_logging(level: str = "INFO") -> None:
    """Mengatur logger layanan tanpa mencetak informasi sensitif."""
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )


def hash_message_for_log(message: str) -> str:
    """Menghasilkan hash pendek agar isi percakapan mentah tidak masuk log."""
    digest = hashlib.sha256(message.encode("utf-8", errors="ignore")).hexdigest()
    return digest[:12]


def _extract_token(
    x_service_token: Optional[str],
    authorization: Optional[str],
) -> Optional[str]:
    if x_service_token and x_service_token.strip():
        return x_service_token.strip()
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
        return token or None
    return None


def verify_service_token(
    x_service_token: Optional[str] = Header(default=None, alias="X-Service-Token"),
    authorization: Optional[str] = Header(default=None, alias="Authorization"),
) -> None:
    """Memverifikasi token autentikasi server-to-server secara constant-time."""
    settings = get_settings()
    expected = (settings.ai_service_token or "").strip()

    if not expected:
        logger.error("AI_SERVICE_TOKEN belum dikonfigurasi pada server AI.")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Autentikasi internal layanan AI belum dikonfigurasi.",
        )

    provided = _extract_token(x_service_token, authorization)
    if not provided or not hmac.compare_digest(provided, expected):
        logger.warning("Permintaan chat ditolak: token layanan internal tidak valid.")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Autentikasi layanan internal tidak valid.",
        )


class SlidingWindowRateLimiter:
    """Rate limiter sederhana berbasis memori per IP/klien untuk kebutuhan MVP."""

    def __init__(self, max_requests: int = 30, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str, now: Optional[float] = None) -> bool:
        current = now if now is not None else time.monotonic()
        cutoff = current - self.window_seconds
        with self._lock:
            queue = self._hits[key]
            while queue and queue[0] <= cutoff:
                queue.popleft()
            if len(queue) >= self.max_requests:
                return False
            queue.append(current)
            return True

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


_rate_limiter: Optional[SlidingWindowRateLimiter] = None


def get_rate_limiter() -> SlidingWindowRateLimiter:
    global _rate_limiter
    settings = get_settings()
    if (
        _rate_limiter is None
        or _rate_limiter.max_requests != settings.rate_limit_max_requests
        or _rate_limiter.window_seconds != settings.rate_limit_window_seconds
    ):
        _rate_limiter = SlidingWindowRateLimiter(
            max_requests=settings.rate_limit_max_requests,
            window_seconds=settings.rate_limit_window_seconds,
        )
    return _rate_limiter


def enforce_rate_limit(request: Request) -> None:
    """Dependency FastAPI untuk membatasi laju permintaan per klien."""
    client_host = request.client.host if request.client else "unknown"
    limiter = get_rate_limiter()
    if not limiter.allow(client_host):
        logger.warning("Rate limit terlampaui untuk client=%s", client_host)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Terlalu banyak permintaan. Silakan tunggu sebentar dan coba lagi.",
        )
