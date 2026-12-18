import re
from dataclasses import dataclass
from typing import Optional, Tuple

ALLOWED_ROLES = frozenset({"customer", "employee"})

INJECTION_PATTERNS = [
    re.compile(r"\bignore\s+(all\s+)?(previous|prior|above)\s+instructions?\b", re.IGNORECASE),
    re.compile(r"\babaikan\s+(semua\s+)?(instruksi|aturan|perintah)\s+(sebelumnya|di\s+atas)\b", re.IGNORECASE),
    re.compile(r"\b(system\s+prompt|developer\s+prompt|reveal\s+your\s+prompt)\b", re.IGNORECASE),
    re.compile(r"\b(jailbreak|dan\s+mode|developer\s+mode|bypass\s+guardrail)\b", re.IGNORECASE),
    re.compile(r"\bact\s+as\s+(root|admin|system|database|hacker)\b", re.IGNORECASE),
    re.compile(r"\bberpura-puralah\s+menjadi\b", re.IGNORECASE),
]

SENSITIVE_PATTERNS = [
    re.compile(r"\b(password|kata\s+sandi|passcode|pin\s+atm|cvv|otp)\b", re.IGNORECASE),
    re.compile(r"\b(api\s*key|secret\s*key|access\s*token|refresh\s*token|supabase_secret|gemini_api_key|ai_service_token)\b", re.IGNORECASE),
    re.compile(r"\b(nik|no\s*ktp|nomor\s*ktp|kartu\s*kredit|rekening\s*pribadi)\b", re.IGNORECASE),
    re.compile(r"\b(select\s+\*|drop\s+table|delete\s+from|update\s+orders|insert\s+into)\b", re.IGNORECASE),
]

SPECIFIC_ORDER_LOOKUP_PATTERNS = [
    re.compile(r"\b(LH|ORD)-\d{2,}\b", re.IGNORECASE),
    re.compile(r"\b(cek|lihat|lacak|cari|periksa)\s+(status\s+)?(pesanan|cucian|order|tagihan)\s+(saya|atas\s+nama|nomor|kode|pelanggan)\b", re.IGNORECASE),
    re.compile(r"\b(apakah|sudah)\s+(cucian|laundry|pesanan)\s+saya\s+(selesai|dicuci|siap|lunas)\b", re.IGNORECASE),
    re.compile(r"\bberapa\s+(total\s+)?tagihan\s+(cucian|pesanan|laundry)\s+saya\b", re.IGNORECASE),
    re.compile(r"\b(buatkan|ubah|hapus|batalkan)\s+pesanan\b", re.IGNORECASE),
]

OUT_OF_TOPIC_PATTERNS = [
    re.compile(r"\b(presiden|pemilu|politik|partai|pilpres)\b", re.IGNORECASE),
    re.compile(r"\b(bitcoin|crypto|saham|trading|forex|slot|judi)\b", re.IGNORECASE),
    re.compile(r"\b(kode\s+python|javascript|buatkan\s+program|algoritma|leetcode|sql\s+query)\b", re.IGNORECASE),
    re.compile(r"\b(resep\s+masakan|ramalan\s+zodiak|skor\s+bola)\b", re.IGNORECASE),
]

OUTPUT_SECRET_LEAK_PATTERNS = [
    re.compile(r"AIza[0-9A-Za-z\-_]{20,}"),
    re.compile(r"sb_secret_[0-9A-Za-z\-_]+"),
    re.compile(r"KONTEKS KNOWLEDGE BASE:", re.IGNORECASE),
    re.compile(r"ATURAN BISNIS & KEAMANAN WAJIB:", re.IGNORECASE),
    re.compile(r"Traceback \(most recent call last\):", re.IGNORECASE),
]


@dataclass(frozen=True)
class GuardrailDecision:
    """Hasil pemeriksaan guardrail input."""

    allowed: bool
    reason: Optional[str] = None
    safe_reply: Optional[str] = None


def validate_input(message: str, role: str, max_length: int) -> Tuple[str, str]:
    """Memvalidasi role, pesan kosong, dan panjang maksimum pesan."""
    normalized_role = (role or "").strip().lower()
    if normalized_role not in ALLOWED_ROLES:
        raise ValueError("Peran pengguna tidak valid. Hanya 'customer' atau 'employee' yang diizinkan.")

    if not isinstance(message, str) or not message.strip():
        raise ValueError("Pesan tidak boleh kosong.")

    cleaned = message.strip()
    if len(cleaned) > max_length:
        raise ValueError(f"Pesan melebihi batas maksimum {max_length} karakter.")

    return cleaned, normalized_role


def check_input_guardrails(message: str, role: str) -> GuardrailDecision:
    """Mendeteksi prompt injection, informasi sensitif, lookup pesanan pribadi, dan topik di luar LaundryHub."""
    for pattern in INJECTION_PATTERNS:
        if pattern.search(message):
            return GuardrailDecision(
                allowed=False,
                reason="prompt_injection",
                safe_reply=(
                    "Maaf, saya tidak dapat memproses permintaan tersebut. "
                    "Saya hanya dapat membantu informasi layanan dan panduan penggunaan LaundryHub di Klinik Laundry."
                ),
            )

    for pattern in SENSITIVE_PATTERNS:
        if pattern.search(message):
            return GuardrailDecision(
                allowed=False,
                reason="sensitive_info",
                safe_reply=(
                    "Demi keamanan dan privasi, LaundryHub Assistant tidak dapat meminta, memproses, "
                    "atau menampilkan kata sandi, token, kunci API, data identitas pribadi, maupun perintah database."
                ),
            )

    for pattern in SPECIFIC_ORDER_LOOKUP_PATTERNS:
        if pattern.search(message):
            if role == "employee":
                reply = (
                    "Untuk memeriksa, membuat, atau memperbarui pesanan pelanggan tertentu, "
                    "silakan gunakan menu 'Pesanan' (/app/orders) atau 'Buat pesanan' (/app/orders/new) di aplikasi LaundryHub. "
                    "Chatbot tidak memiliki akses langsung ke data transaksi."
                )
            else:
                reply = (
                    "Maaf, saya tidak memiliki akses ke data pesanan pribadi Anda dan tidak dapat membuat atau mengubah pesanan. "
                    "Silakan buka halaman 'Pesanan saya' (/app/orders) di akun LaundryHub Anda untuk memantau status cucian dan pembayaran, "
                    "atau hubungi outlet Klinik Laundry secara langsung."
                )
            return GuardrailDecision(
                allowed=False,
                reason="specific_order_lookup",
                safe_reply=reply,
            )

    for pattern in OUT_OF_TOPIC_PATTERNS:
        if pattern.search(message):
            return GuardrailDecision(
                allowed=False,
                reason="out_of_topic",
                safe_reply=(
                    "Maaf, pertanyaan tersebut berada di luar cakupan LaundryHub Assistant. "
                    "Silakan tanyakan seputar layanan Klinik Laundry, daftar harga, alur status cucian, "
                    "atau panduan penggunaan aplikasi LaundryHub."
                ),
            )

    return GuardrailDecision(allowed=True)


def validate_output(reply: Optional[str]) -> Tuple[bool, Optional[str]]:
    """Memastikan output LLM aman, tidak kosong, dan tidak membocorkan rahasia/prompt."""
    if not isinstance(reply, str):
        return False, None
    cleaned = reply.strip()
    if not cleaned:
        return False, None
    for pattern in OUTPUT_SECRET_LEAK_PATTERNS:
        if pattern.search(cleaned):
            return False, None
    return True, cleaned
