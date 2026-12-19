import json
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Set

from app.config import DEFAULT_KB_DIR

INDONESIAN_STOPWORDS: Set[str] = {
    "ada",
    "adalah",
    "agar",
    "apa",
    "apakah",
    "atau",
    "bagaimana",
    "bagi",
    "berapa",
    "bisa",
    "buat",
    "dan",
    "dari",
    "di",
    "dengan",
    "ini",
    "itu",
    "jadi",
    "jika",
    "juga",
    "kalau",
    "kami",
    "kapan",
    "ke",
    "kecil",
    "kita",
    "lagi",
    "mau",
    "melalui",
    "nya",
    "oleh",
    "pada",
    "saja",
    "saya",
    "sebagai",
    "secara",
    "sudah",
    "tentang",
    "tidak",
    "untuk",
    "yang",
}


def preprocess_text(text: str) -> List[str]:
    """Melakukan preprocessing teks: lowercase, hapus tanda baca, tokenisasi, dan filter stopword."""
    normalized = re.sub(r"[^a-z0-9\s-]", " ", text.lower())
    tokens = [tok.strip("-") for tok in normalized.split() if len(tok.strip("-")) >= 2]
    return [tok for tok in tokens if tok not in INDONESIAN_STOPWORDS]


@dataclass(frozen=True)
class KnowledgeChunk:
    """Satu potongan dokumen knowledge base untuk retrieval ringan."""

    chunk_id: str
    title: str
    content: str
    roles: Sequence[str]
    tokens: frozenset[str]


@dataclass(frozen=True)
class FaqEntry:
    """Entri FAQ terstruktur untuk retrieval dan fallback lokal."""

    faq_id: str
    roles: Sequence[str]
    keywords: Sequence[str]
    question: str
    answer: str


class KnowledgeBase:
    """Memuat knowledge base Markdown & JSON serta menyediakan retrieval ringan."""

    def __init__(self, kb_dir: Path = DEFAULT_KB_DIR) -> None:
        self.kb_dir = kb_dir
        self.chunks: List[KnowledgeChunk] = []
        self.faqs: List[FaqEntry] = []
        self._load()

    def _load(self) -> None:
        self._load_markdown("general.md", roles=("customer", "employee"))
        self._load_markdown("customer_guide.md", roles=("customer",))
        self._load_markdown("employee_guide.md", roles=("employee",))
        self._load_services_catalog("services_catalog.json")
        self._load_faqs("faq.json")

    def _load_markdown(self, filename: str, roles: Sequence[str]) -> None:
        path = self.kb_dir / filename
        if not path.exists():
            return
        raw = path.read_text(encoding="utf-8")
        sections = re.split(r"\n(?=##\s+)", raw)
        for idx, section in enumerate(sections):
            cleaned = section.strip()
            if not cleaned:
                continue
            first_line = cleaned.splitlines()[0].lstrip("#").strip()
            tokens = frozenset(preprocess_text(cleaned))
            self.chunks.append(
                KnowledgeChunk(
                    chunk_id=f"{filename}:{idx}",
                    title=first_line,
                    content=cleaned,
                    roles=roles,
                    tokens=tokens,
                )
            )

    def _load_services_catalog(self, filename: str) -> None:
        path = self.kb_dir / filename
        if not path.exists():
            return
        data = json.loads(path.read_text(encoding="utf-8"))
        lines = [
            "Katalog Layanan & Harga Klinik Laundry (LaundryHub):",
            f"Catatan sumber: {data.get('source_note', '')}",
        ]
        for svc in data.get("services", []):
            lines.append(
                f"- {svc['name']} ({svc['price_display']}): {svc['description']} "
                f"Estimasi selesai: {svc['estimated_completion']}."
            )
        if data.get("disclaimer"):
            lines.append(f"Catatan: {data['disclaimer']}")
        content = "\n".join(lines)
        self.chunks.append(
            KnowledgeChunk(
                chunk_id=f"{filename}:catalog",
                title="Katalog Layanan dan Harga",
                content=content,
                roles=("customer", "employee"),
                tokens=frozenset(preprocess_text(content)),
            )
        )

    def _load_faqs(self, filename: str) -> None:
        path = self.kb_dir / filename
        if not path.exists():
            return
        items = json.loads(path.read_text(encoding="utf-8"))
        for item in items:
            entry = FaqEntry(
                faq_id=item["id"],
                roles=tuple(item.get("roles", ("customer", "employee"))),
                keywords=tuple(item.get("keywords", ())),
                question=item["question"],
                answer=item["answer"],
            )
            self.faqs.append(entry)
            combined = f"{entry.question}\n{entry.answer}\n{' '.join(entry.keywords)}"
            self.chunks.append(
                KnowledgeChunk(
                    chunk_id=f"faq:{entry.faq_id}",
                    title=entry.question,
                    content=f"Tanya: {entry.question}\nJawab: {entry.answer}",
                    roles=entry.roles,
                    tokens=frozenset(preprocess_text(combined)),
                )
            )

    def retrieve(self, query: str, role: str, top_k: int = 4) -> List[KnowledgeChunk]:
        """Mengambil potongan knowledge base yang paling relevan dengan query dan role."""
        query_tokens = set(preprocess_text(query))
        scored: List[tuple[float, KnowledgeChunk]] = []

        for chunk in self.chunks:
            if role not in chunk.roles:
                continue
            overlap = len(query_tokens & chunk.tokens)
            # Beri bobot tambahan jika frasa kunci muncul langsung di judul
            title_tokens = set(preprocess_text(chunk.title))
            title_overlap = len(query_tokens & title_tokens)
            score = overlap + (title_overlap * 1.5)
            if score > 0:
                scored.append((score, chunk))

        scored.sort(key=lambda pair: pair[0], reverse=True)
        selected = [chunk for _, chunk in scored[:top_k]]

        # Jika query terlalu umum, sertakan ringkasan umum & katalog layanan agar LLM tetap terarah
        if not selected:
            defaults = [
                c
                for c in self.chunks
                if role in c.roles and (c.chunk_id.startswith("general.md") or c.chunk_id.startswith("services_catalog"))
            ]
            return defaults[:top_k]

        return selected


@lru_cache(maxsize=1)
def get_knowledge_base() -> KnowledgeBase:
    """Mengembalikan instance KnowledgeBase yang di-cache."""
    return KnowledgeBase()
