# LaundryHub AI Chatbot Service (`AI-service`)

Layanan microservice FastAPI independen untuk **LaundryHub Assistant**, asisten virtual resmi UMKM **Klinik Laundry** (Tim **A26-CS069**, Program Asah 2026 oleh Dicoding didukung GoTo — Learning Path: Next-Gen AI Engineer).

Layanan ini berdiri terpisah dari `forecasting-api/` (yang berjalan di port `8000`) dan menggunakan port default `8001`.

---

## 1. Pemetaan Main Quest Checklist (Next-Gen AI Engineer)

| No | Checklist Wajib Main Quest | Implementasi di `AI-service/` |
|---|---|---|
| 1 | Menjelaskan permasalahan yang mau diselesaikan oleh model di README | Dijelaskan pada bagian *Latar Belakang & Permasalahan* di bawah. |
| 2 | Membangun model/sistem AI yang disesuaikan dengan data tim/repositori | Knowledge base bersumber dari data layanan `scripts/seed.mjs`, konstanta status `src/lib/constants.js`, serta panduan operasional aplikasi LaundryHub. |
| 3 | Menerapkan tahapan preprocessing data sebelum digunakan oleh model AI | Fungsi `preprocess_text()` pada `app/knowledge_base.py` (case-folding, penghapusan tanda baca, tokenisasi, dan filtering stopword bahasa Indonesia) sebelum retrieval konteks. |
| 4 | Mencantumkan sumber data, dataset, atau library yang digunakan di README | Dicantumkan pada bagian *Sumber Data & Library*. |
| 5 | Membangun fitur tambahan generatif AI menggunakan API model proprietary | Menggunakan **Google Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`) melalui SDK resmi `google-genai`. |
| 6 | Membandingkan minimal 2 model/konfigurasi dengan metrik yang sama + alasan pemilihan | Tersedia pada bagian *Perbandingan Konfigurasi & Pemilihan Model*. |
| 7 | Mengembangkan REST API menggunakan FastAPI untuk serving yang diakses backend aplikasi | Endpoint `GET /health` dan `POST /chat` diakses server-to-server oleh TanStack Start (`src/lib/api/chatbot.server-fns.js`). |

---

## 2. Latar Belakang & Permasalahan

Pelanggan Klinik Laundry sering menanyakan daftar layanan, harga, estimasi waktu pengerjaan, cara memesan secara walk-in, dan cara memantau status cucian. Di sisi lain, karyawan membutuhkan panduan cepat untuk membuat akun pelanggan, mencatat pesanan walk-in, memperbarui status pengerjaan (`Diterima → Dicuci → Dikeringkan → Disetrika → Selesai`), serta mencatat pembayaran.

**LaundryHub Assistant** menyelesaikan masalah ini dengan menyediakan asisten percakapan berbahasa Indonesia yang:
- Terbatas hanya pada informasi terverifikasi (grounded knowledge base) sehingga tidak mengarang harga atau status pesanan.
- Menyadari peran pengguna terverifikasi (`customer` atau `employee`) dari server TanStack Start.
- Dilengkapi guardrails keamanan dan fallback FAQ lokal agar aplikasi tetap andal jika API LLM mengalami gangguan.

---

## 3. Arsitektur Layanan

```text
Browser (React ChatbotWidget)
   │  (memanggil TanStack Server Function)
   ▼
TanStack Start Server (src/lib/api/chatbot.server-fns.js)
   │  1. Validasi pesan (Zod)
   │  2. Autentikasi & verifikasi role via requireRole('customer', 'employee')
   │  3. Teruskan hanya { message, role } + header X-Service-Token
   ▼
FastAPI AI Service (AI-service/app/main.py — Port 8001)
   ├── security.py       : Verifikasi X-Service-Token (constant-time) & rate limiting
   ├── guardrails.py     : Validasi panjang/role, deteksi prompt injection, PII/secret, lookup order spesifik, out-of-topic
   ├── knowledge_base.py : Preprocessing teks + lightweight retrieval dari Markdown & JSON
   ├── prompts.py        : System prompt LaundryHub Assistant sesuai role
   ├── llm_gemini.py     : Google Gemini 3.5 Flash-Lite via SDK google-genai (timeout & parameter terkonfigurasi)
   └── fallback.py       : FAQ lokal deterministik (mode="fallback") saat Gemini gagal/timeout/invalid
```

---

## 4. Sumber Data, Knowledge Base & Preprocessing

### Sumber Data & Library
- **Data Internal Repositori:**
  - `scripts/seed.mjs`: daftar layanan awal (`Laundry Reguler` Rp7.000/kg, `Laundry Express` Rp12.000/kg, `Cuci Sepatu` Rp25.000/pcs).
  - `src/lib/constants.js`: daftar status pesanan (`Diterima`, `Dicuci`, `Dikeringkan`, `Disetrika`, `Selesai`), unit layanan (`kg`, `pcs`, `pasang`), dan metode pembayaran (`Tunai`, `Transfer`, `QRIS`).
- **Data Contoh (Dummy):**
  - Jam operasional contoh dan estimasi durasi pengerjaan pada `knowledge_base/general.md` dan `knowledge_base/services_catalog.json` diberi label eksplisit `[DATA CONTOH / DUMMY]`.
- **Library Utama:** `fastapi`, `uvicorn`, `pydantic`, `pydantic-settings`, `python-dotenv`, `google-genai`, `pytest`, `httpx`.

### Preprocessing & Retrieval Ringan
Sebelum query dikirim ke Gemini, `app/knowledge_base.py` menjalankan `preprocess_text()`:
1. Lowercasing dan normalisasi karakter non-alfanumerik.
2. Tokenisasi kata (panjang minimal 2 karakter).
3. Filtering stopword bahasa Indonesia (`yang`, `dan`, `di`, `untuk`, `bagaimana`, dll.).
4. Pencocokan skor overlap token antara query dan chunk knowledge base yang sesuai dengan `role` pengguna (`top_k=4`), sehingga hanya konteks relevan yang masuk ke prompt.

---

## 5. System Prompt & Integrasi Gemini

- **Model Tunggal:** `gemini-3.5-flash-lite` (dikonfigurasi melalui `GEMINI_MODEL`).
- **SDK:** `google-genai` (`genai.Client` + `types.GenerateContentConfig`).
- **Parameter Terkonfigurasi:**
  - `GEMINI_TEMPERATURE` (default `0.2` — rendah agar jawaban faktual dan konsisten).
  - `GEMINI_MAX_OUTPUT_TOKENS` (default `512`).
  - `GEMINI_TIMEOUT_SECONDS` (default `15`).
- System prompt (`app/prompts.py`) memerintahkan asisten untuk selalu menjawab dalam bahasa Indonesia yang sopan dan ringkas, hanya memakai konteks knowledge base, mengarahkan cek status pesanan pribadi ke `/app/orders`, menjelaskan pemesanan hanya secara walk-in, dan menolak permintaan di luar cakupan LaundryHub.

---

## 6. Perbandingan Konfigurasi & Pemilihan Model

Evaluasi desain membandingkan dua mode/konfigurasi yang tersedia pada arsitektur `AI-service`:

| Aspek / Metrik | Konfigurasi A: `gemini-3.5-flash-lite` + Retrieval + Guardrails (Dipilih) | Konfigurasi B: Pencocokan FAQ Lokal Statis (`fallback.py`) |
|---|---|---|
| **Relevansi Jawaban** | Tinggi — memahami variasi kalimat natural bahasa Indonesia | Sedang — bergantung pada kecocokan kata kunci/token FAQ |
| **Factual Grounding** | Tinggi — dibatasi konteks hasil retrieval (`top_k=4`) & `temperature=0.2` | Sangat Tinggi — 100% deterministik dari `faq.json` |
| **Konsistensi Peran** | Tinggi — instruksi sistem terpisah untuk `customer` dan `employee` | Tinggi — filter `roles` pada setiap entri FAQ |
| **Efektivitas Guardrails** | Tinggi — deteksi pra-LLM + validasi pasca-LLM | Tinggi — melewati filter guardrail yang sama |
| **Ketergantungan Jaringan** | Membutuhkan API Google Gemini & `GEMINI_API_KEY` | Nol ketergantungan eksternal (offline-safe) |

**Alasan Pemilihan:** Konfigurasi A (`gemini-3.5-flash-lite` dengan `temperature=0.2` dan retrieval konteks) dipilih sebagai jalur utama karena mampu menjawab pertanyaan pengguna dengan bahasa yang natural sekaligus tetap grounded pada knowledge base. Konfigurasi B dipertahankan sebagai mekanisme **fallback otomatis** agar layanan tetap merespons dengan aman saat API Gemini tidak tersedia atau melewati batas waktu.

---

## 7. Guardrails Keamanan & Keterbatasan

### Guardrails yang Diterapkan
1. **Validasi Input:** Menolak pesan kosong, pesan > `MAX_MESSAGE_LENGTH` (1000 karakter), dan peran selain `customer` / `employee` (HTTP `400`).
2. **Autentikasi Internal:** Endpoint `POST /chat` wajib menyertakan `X-Service-Token` yang cocok dengan `AI_SERVICE_TOKEN` menggunakan `hmac.compare_digest` (HTTP `401` jika tidak valid).
3. **Rate Limiting:** Pembatasan permintaan per klien (`RATE_LIMIT_MAX_REQUESTS=30` per `60` detik, HTTP `429`).
4. **Deteksi Prompt Injection:** Memblokir upaya override instruksi (`ignore previous instructions`, `system prompt`, `jailbreak`, dll.).
5. **Deteksi Informasi Sensitif:** Memblokir permintaan/input terkait kata sandi, API key, token, OTP, NIK/KTP, atau query SQL.
6. **Proteksi Data Pesanan Pribadi:** Pertanyaan tentang kode pesanan spesifik (mis. `LH-202601`) atau status cucian pribadi diarahkan ke `/app/orders` tanpa memanggil LLM.
7. **Validasi Output & Safe Logging:** Memeriksa output LLM dari kebocoran token/prompt dan hanya mencatat hash pesan (`sha256[:12]`) di log, bukan isi percakapan mentah atau API key.

### Keterbatasan Prototipe
- Guardrail berbasis pola regex dapat memiliki false negative pada variasi frasa tidak terduga atau bahasa campuran yang sangat tersamar.
- Rate limiter bersifat in-memory per proses (tidak terdistribusi lintas instance).
- Pengetahuan layanan bersifat statis dari file knowledge base lokal (tidak melakukan query real-time ke database produksi).

---

## 8. Konfigurasi Environment

Salin `AI-service/.env.example` menjadi `AI-service/.env` dan isi nilai rahasia secara lokal:

```env
GEMINI_API_KEY=isi_api_key_gemini_anda
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_TEMPERATURE=0.2
GEMINI_MAX_OUTPUT_TOKENS=512
GEMINI_TIMEOUT_SECONDS=15

AI_SERVICE_TOKEN=isi_token_internal_acak_yang_sama_dengan_root_env
AI_HOST=127.0.0.1
AI_PORT=8001

MAX_MESSAGE_LENGTH=1000
RATE_LIMIT_MAX_REQUESTS=30
RATE_LIMIT_WINDOW_SECONDS=60
LOG_LEVEL=INFO
```

Pada root aplikasi LaundryHub (`.env`), tambahkan:

```env
AI_SERVICE_URL=http://127.0.0.1:8001
AI_SERVICE_TOKEN=isi_token_internal_acak_yang_sama
```

> **Penting:** Jangan pernah menaruh `GEMINI_API_KEY` atau `AI_SERVICE_TOKEN` di variabel `VITE_*` atau kode frontend, dan jangan commit file `.env`.

---

## 9. Instalasi & Menjalankan di Windows

Dari direktori root repositori:

```powershell
cd AI-service
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
copy .env.example .env
# Edit AI-service\.env untuk mengisi GEMINI_API_KEY dan AI_SERVICE_TOKEN
cd ..
```

Menjalankan layanan AI:

```powershell
npm run ai-service
```

Atau langsung dari folder `AI-service/`:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

### Dokumentasi Swagger (OpenAPI)
Saat layanan berjalan, buka browser ke:
- Swagger UI: `http://127.0.0.1:8001/docs`
- ReDoc: `http://127.0.0.1:8001/redoc`

---

## 10. Contoh Request & Response API

### `GET /health`
```json
{
  "status": "ok",
  "service": "laundryhub-ai-service",
  "model": "gemini-3.5-flash-lite",
  "llm_configured": true
}
```

### `POST /chat`
Header wajib: `X-Service-Token: <AI_SERVICE_TOKEN>`

Request:
```json
{
  "message": "Bagaimana cara melihat status laundry saya?",
  "role": "customer"
}
```

Response (`mode` bernilai `"llm"`, `"fallback"`, atau `"guardrail"`):
```json
{
  "success": true,
  "reply": "Anda dapat melihat status pengerjaan melalui halaman 'Pesanan saya' (/app/orders) pada akun LaundryHub.",
  "mode": "llm"
}
```

---

## 11. Pengujian & Smoke Test

### Menjalankan Unit Test (Pytest dengan Mock LLM Provider)
```powershell
cd AI-service
.\.venv\Scripts\python.exe -m pytest -v
```

### Menjalankan Smoke Test Koneksi Gemini 3.5 Flash-Lite
Membutuhkan `GEMINI_API_KEY` yang valid di `AI-service/.env` (tidak mencetak API key):
```powershell
cd AI-service
.\.venv\Scripts\python.exe scripts\smoke_test_gemini.py
```
