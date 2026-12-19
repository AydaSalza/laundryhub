import re
from typing import Optional

from app.knowledge_base import KnowledgeBase, preprocess_text

GREETING_PATTERN = re.compile(
    r"^(halo|hai|hi|hello|selamat\s+(pagi|siang|sore|malam)|assalamualaikum|permisi)\b",
    re.IGNORECASE,
)
THANKS_PATTERN = re.compile(r"\b(terima\s+kasih|makasih|thanks|thank\s+you)\b", re.IGNORECASE)


def generate_faq_fallback(message: str, role: str, kb: KnowledgeBase) -> str:
    """Menghasilkan jawaban fallback berbasis FAQ lokal tanpa LLM."""
    cleaned = message.strip()

    if THANKS_PATTERN.search(cleaned) and len(cleaned) <= 60:
        return (
            "Sama-sama! Jika ada pertanyaan lain seputar layanan Klinik Laundry atau "
            "panduan penggunaan LaundryHub, silakan tanyakan kembali."
        )

    if GREETING_PATTERN.search(cleaned) and len(cleaned.split()) <= 5:
        if role == "employee":
            return (
                "Halo! Saya LaundryHub Assistant. Saat ini layanan AI utama sedang beralih ke mode FAQ lokal. "
                "Anda dapat menanyakan cara membuat akun pelanggan, mencatat pesanan walk-in, memperbarui status laundry "
                "(Diterima -> Dicuci -> Dikeringkan -> Disetrika -> Selesai), atau mencatat pembayaran."
            )
        return (
            "Halo! Saya LaundryHub Assistant untuk Klinik Laundry. Saat ini layanan AI utama sedang beralih ke mode FAQ lokal. "
            "Anda dapat menanyakan daftar layanan, harga, estimasi waktu pengerjaan, cara pesan walk-in, atau cara cek status pesanan."
        )

    query_tokens = set(preprocess_text(cleaned))
    best_score = 0.0
    best_answer: Optional[str] = None

    for faq in kb.faqs:
        if role not in faq.roles:
            continue
        faq_tokens = set(preprocess_text(f"{faq.question} {' '.join(faq.keywords)}"))
        overlap = len(query_tokens & faq_tokens)
        keyword_hits = sum(1 for kw in faq.keywords if kw.lower() in cleaned.lower())
        score = overlap + (keyword_hits * 1.5)
        if score > best_score:
            best_score = score
            best_answer = faq.answer

    if best_answer and best_score >= 1.5:
        return best_answer

    if role == "employee":
        return (
            "Maaf, asisten AI sedang dalam mode FAQ lokal dan pertanyaan tersebut belum memiliki jawaban otomatis yang sesuai. "
            "Untuk panduan operasional karyawan, silakan periksa menu Pelanggan, Buat pesanan, Pesanan, atau hubungi Owner Klinik Laundry."
        )

    return (
        "Maaf, asisten AI sedang dalam mode FAQ lokal dan informasi tersebut belum tersedia. "
        "Anda dapat melihat daftar layanan dasar (Laundry Reguler Rp7.000/kg, Laundry Express Rp12.000/kg, Cuci Sepatu Rp25.000/pcs), "
        "memantau status cucian di halaman 'Pesanan saya' (/app/orders), atau menghubungi pihak Klinik Laundry secara langsung."
    )
