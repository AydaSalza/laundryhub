# LaundryHub

LaundryHub adalah aplikasi web untuk mencatat dan memantau operasional laundry. Aplikasi ini menyatukan tiga peran, yaitu Owner, Karyawan (Employee), dan Pelanggan (Customer), dalam satu basis kode.

- Owner memantau dashboard, pesanan, layanan, dan akun karyawan. Owner tidak mengubah transaksi pesanan atau pembayaran.
- Karyawan membuat akun pelanggan, mencatat pesanan walk-in, memperbarui status, mengelola detail pesanan, dan mencatat pembayaran.
- Pelanggan melihat layanan, status pesanan, riwayat pembayaran, dan profilnya sendiri.

Dokumentasi lain:

- [Spesifikasi kebutuhan per role](docs/SKS-per-role.md)
- [Panduan penggunaan](docs/panduan-penggunaan.md)
- [Catatan hasil uji](docs/catatan-hasil-uji.md)
- [Dokumentasi layanan AI chatbot](AI-service/README.md)
- [Ringkasan temuan data](data-science/scripts/ringkasan_temuan.md)

Catatan feedback UMKM belum tersedia karena sesi demo dan umpan balik UMKM belum dilaksanakan.

## Fitur utama

- Login berbasis role dengan Supabase Auth. Aplikasi tidak menyediakan pendaftaran publik. Akun baru mendapat role `customer` secara default, akun karyawan dibuat owner, dan akun pelanggan dibuat karyawan.
- Dashboard owner berisi ringkasan pesanan, pendapatan, piutang, distribusi status, layanan terlaris, tren harian, dan kartu prediksi jumlah pesanan.
- Owner dapat melihat semua pesanan secara read-only, mengelola layanan, melihat daftar akun operasional, dan menambah akun karyawan.
- Alur karyawan untuk membuat akun pelanggan, membuat pesanan walk-in, mencari dan memfilter pesanan, mengubah detail pesanan, memperbarui status secara berurutan, serta mencatat pembayaran bertahap.
- Halaman pelanggan untuk melihat pesanan aktif atau terakhir, katalog layanan aktif, detail pesanan, riwayat status, dan pembayaran.
- Chatbot LaundryHub Assistant untuk role `customer` dan `employee` melalui layanan FastAPI terpisah.
- Prediksi jumlah pesanan untuk owner dan ringkasan prediksi di beranda karyawan.
- Prediksi waktu penyelesaian saat membuat pesanan untuk layanan yang didukung model.

## Teknologi

- React 19, TanStack Start, TanStack Router, dan TanStack React Query
- Supabase Auth, Supabase PostgreSQL, Supabase SSR, dan RPC PostgreSQL
- Drizzle ORM untuk skema dan migrasi
- Zod untuk validasi input
- Tailwind CSS, Framer Motion, dan Recharts
- FastAPI di `forecasting-api/` untuk prediksi
- FastAPI di `AI-service/` untuk chatbot

## Prasyarat

- Node.js 22 atau versi yang kompatibel dengan `package.json`
- npm
- Python 3.10 atau lebih baru untuk layanan prediksi dan AI
- Proyek Supabase atau PostgreSQL yang dapat diakses untuk lingkungan development atau testing
- Git

Layanan Python tidak wajib untuk membuka halaman inti. Jika layanan prediksi atau chatbot tidak berjalan, fitur terkait menampilkan pesan bahwa layanan belum tersedia.

## Instalasi

```bash
git clone <REPOSITORY_URL>
cd laundryhub
npm install
```

Salin konfigurasi contoh:

```powershell
Copy-Item .env.example .env
```

Di bash atau Git Bash:

```bash
cp .env.example .env
```

## Konfigurasi environment

Isi `.env` di root aplikasi. Jangan menulis nilai rahasia ke variabel yang diawali `VITE_`, karena variabel tersebut dikirim ke browser.

| Variabel | Dipakai oleh | Keterangan |
|---|---|---|
| `DATABASE_URL` | Script database dan import | Connection string PostgreSQL. Dipakai oleh `scripts/import-data.mjs`, `db/index.js`, dan script pemeriksaan database. |
| `MIGRATION_DATABASE_URL` | Migrasi dan seed | Connection string untuk `npm run db:migrate`. `scripts/seed.mjs` memakai variabel ini lalu fallback ke `DATABASE_URL`. |
| `VITE_SUPABASE_URL` | Browser dan server | URL proyek Supabase. Boleh tersedia di client. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser dan server | Publishable key Supabase. Boleh tersedia di client. |
| `SUPABASE_SECRET_KEY` | Server saja | Secret key untuk operasi admin, termasuk pembuatan akun oleh owner atau karyawan. Jangan pernah memakai prefix `VITE_`. |
| `FORECASTING_URL` | Server saja | URL layanan prediksi. Untuk lokal isi `http://127.0.0.1:8000`. Untuk deployment, gunakan URL HTTPS yang dapat dijangkau server aplikasi. |
| `AI_SERVICE_URL` | Server saja | URL layanan chatbot. Default lokal `http://127.0.0.1:8001`. |
| `AI_SERVICE_TOKEN` | Server saja | Token internal yang sama dengan `AI_SERVICE_TOKEN` di `AI-service/.env`. |
| `LAUNDRYHUB_IMPORT_ENV` | Script import | Hanya untuk `db:import --apply`. Nilainya harus `development` atau `test`. Jangan diisi untuk production. |
| `APP_URL` | Server saja | Origin publik aplikasi tanpa garis miring akhir, misalnya `https://laundryhub.example.com`. Wajib HTTPS untuk host non-localhost, harus sama dengan domain kanonis, dan dipakai untuk redirect verifikasi email, reset password, serta OAuth Google. |
| `OWNER_SETUP_KEY` | Server saja | Kode acak minimal 32 karakter untuk membuka halaman `/register-owner`. Kosongkan setelah owner pertama dibuat. Jangan memakai prefix `VITE_`. |

Konfigurasi layanan chatbot ada di file terpisah, yaitu `AI-service/.env`, dan dijelaskan di [AI-service/README.md](AI-service/README.md).

## Autentikasi dan pendaftaran

- Pelanggan dapat mendaftar sendiri di `/register` dengan email dan kata sandi, atau memakai tombol Google. Role akun baru selalu dibuat `customer` oleh trigger database, bukan dari input klien.
- Owner pertama didaftarkan sekali di `/register-owner` dengan `OWNER_SETUP_KEY`. Setelah owner ada, halaman ini menolak pendaftaran baru. Satu owner dijaga juga oleh unique partial index pada migration `0020_single_owner_and_oauth_profile.sql`.
- Karyawan tetap dibuat owner dari menu Karyawan dan login memakai email dan kata sandi.
- Lupa kata sandi tersedia di `/forgot-password` untuk semua akun email/password. Tautan reset diarahkan ke `/auth/callback` lalu diteruskan ke `/reset-password` berdasarkan cookie penanda recovery.
- Login Google memerlukan provider Google yang diaktifkan di Supabase Dashboard dan redirect URL `https://<domain>/auth/callback` di Supabase serta Google Cloud Console. Detailnya ada di [docs/panduan-penggunaan.md](docs/panduan-penggunaan.md).

## Menyiapkan database lokal atau testing

Perintah berikut menulis ke database. Jalankan hanya terhadap database development atau testing yang memang boleh diubah. Jangan menjalankan migrasi, seed, atau import ke database production.

```bash
npm run db:migrate
npm run db:seed
```

- `npm run db:migrate` menerapkan migrasi di folder `drizzle/` sampai migrasi terbaru. Perintah ini memakai `MIGRATION_DATABASE_URL`.
- `npm run db:seed` menambahkan tiga layanan awal, yaitu Laundry Reguler, Laundry Express, dan Cuci Sepatu. Seed dilewati jika tabel `services` sudah berisi data. Seed tidak membuat akun pengguna. Perintah ini memakai `MIGRATION_DATABASE_URL` lalu fallback ke `DATABASE_URL`.
- Untuk membuat migrasi baru, gunakan `npm run db:generate` setelah mengubah skema di `db/schema/`.
- Untuk database testing terisolasi, siapkan `.env.testing` dengan `MIGRATION_DATABASE_URL` lalu jalankan `npm run db:migrate:testing`. Konfigurasi testing tidak membaca `DATABASE_URL` dari `.env` utama.

Pelanggan mendaftar sendiri di `/register` atau masuk dengan Google. Owner pertama dibuat sekali di `/register-owner` memakai `OWNER_SETUP_KEY`, lalu owner membuat akun karyawan dari menu Karyawan. Owner dan karyawan tetap login memakai email dan kata sandi. Langkah konfigurasi OAuth production ada di [docs/panduan-penggunaan.md](docs/panduan-penggunaan.md#mengaktifkan-login-google-dan-email-reset-password).

## Mengimpor data dummy

Data dummy tidak disertakan di repositori karena folder `data/` masuk `.gitignore`. Jika ingin memakai dataset tim, siapkan file berikut secara lokal:

```text
data/raw/LaundryHub_dataset.xlsx
```

Script import membaca sheet `users`, `services`, `orders`, dan `payments` dari file tersebut. Script juga membutuhkan `.env` dengan `DATABASE_URL`, `VITE_SUPABASE_URL`, dan `SUPABASE_SECRET_KEY`.

Periksa dulu tanpa menulis data:

```bash
npm run db:import -- --dry-run
```

Di PowerShell, contoh apply ke database development:

```powershell
$env:LAUNDRYHUB_IMPORT_ENV = 'development'
npm run db:import -- --apply
```

Di bash:

```bash
LAUNDRYHUB_IMPORT_ENV=development npm run db:import -- --apply
```

Mode default hanya mengimpor sampel: satu owner, tiga karyawan, enam pelanggan, dan maksimal 100 pesanan. Tambahkan `--full` untuk mengimpor seluruh isi dataset. Script menolak `--apply` jika `LAUNDRYHUB_IMPORT_ENV` bukan `development` atau `test`.

Akun hasil import dibuat dengan kata sandi acak yang tidak dicetak ke terminal. Untuk bisa masuk saat demo, atur ulang kata sandi akun tersebut lewat Supabase Dashboard pada menu Authentication. Jangan memakai kata sandi bersama yang ditulis di dokumen lama.

## Menjalankan aplikasi

```bash
npm run dev
```

Buka URL lokal yang muncul di terminal. Untuk mencoba hasil build produksi secara lokal:

```bash
npm run build
npm start
```

`npm run dev` dan `npm run build` menjalankan generator route TanStack terlebih dahulu.

## Menjalankan layanan layanan AI dan prediksi

Kedua layanan berjalan terpisah dari aplikasi utama.

### Layanan prediksi

Sekali saja:

```powershell
cd forecasting-api
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
cd ..
```

Pastikan file model tersedia di `forecasting-api/models/` dan `FORECASTING_URL=http://127.0.0.1:8000` ada di `.env` root. Lalu jalankan di terminal lain:

```bash
npm run forecast
```

Layanan ini memakai `VITE_SUPABASE_URL` dan `SUPABASE_SECRET_KEY` dari `.env` root untuk mengambil data pesanan saat memprediksi jumlah pesanan. Tanpa layanan ini, kartu prediksi menampilkan pesan belum dapat dimuat dan tombol coba lagi. Halaman lain tetap dapat dipakai.

### Layanan chatbot

Ikuti petunjuk instalasi di [AI-service/README.md](AI-service/README.md), lalu jalankan di terminal lain:

```bash
npm run ai-service
```

Chatbot membutuhkan `AI_SERVICE_TOKEN` yang sama di `.env` root dan `AI-service/.env`. `GEMINI_API_KEY` diperlukan untuk mode LLM. Jika Gemini tidak tersedia, layanan memakai fallback FAQ lokal. Chatbot hanya tampil untuk role `customer` dan `employee` yang sudah login.

## Pengujian

Perintah pemeriksaan JavaScript dan build yang tidak membutuhkan database:

```bash
npm test
npm run lint
npm run build
```

Test Python dapat dijalankan jika dependency pengujian sudah terpasang di environment layanan masing-masing:

```powershell
cd AI-service
.\.venv\Scripts\python.exe -m pytest -v
```

```powershell
cd forecasting-api
.\.venv\Scripts\python.exe -m pytest -v
```

Catatan pengujian terbaru, status yang belum dijalankan, dan kebutuhan database terisolasi ada di [docs/catatan-hasil-uji.md](docs/catatan-hasil-uji.md). Lint, build, dan unit test tidak membuktikan keamanan RLS maupun transaksi PostgreSQL.

## Struktur repositori

```text
src/routes/       Route TanStack dan endpoint API aplikasi
src/pages/        Halaman owner, karyawan, pelanggan, dan profil
src/components/   Komponen UI, forecast, dan chatbot
src/lib/api/      Server function per modul
src/lib/server/   Autentikasi, otorisasi, dan pemetaan error
lib/              Client Supabase untuk browser, server, dan admin
db/schema/        Skema Drizzle
drizzle/          File migrasi SQL dan metadata
scripts/          Seed, import, generator route, dan helper layanan
tests/            Unit test dan static check JavaScript
AI-service/       Layanan chatbot FastAPI
forecasting-api/  Layanan prediksi FastAPI dan model
data-science/     Dataset olahan, hasil analisis, dan artefak model
docs/             Dokumen kebutuhan, panduan, dan hasil uji
```

## Batasan yang diketahui

- Notifikasi perubahan status untuk pelanggan belum tersedia.
- Hasil prediksi sudah tampil di dashboard, tetapi belum ada tombol unduh di aplikasi.
- Prediksi waktu penyelesaian belum mengisi otomatis field estimasi selesai saat membuat pesanan. Karyawan tetap mengisi dan mengonfirmasi nilai tersebut.
- Endpoint `/api/forecast` dan `/api/completion-time` belum memiliki pemeriksaan sesi atau role di kode route. Pembatasan akses untuk kedua endpoint ini perlu ditambahkan sebelum deployment publik.
- Hasil prediksi dan chatbot adalah alat bantu berbasis data dummy. Keduanya bukan jaminan waktu penyelesaian atau kebenaran operasional.
- Catatan feedback UMKM belum tersedia karena demo UMKM belum dilaksanakan.
- Semua pengujian database, RLS, migrasi, dan integrasi Supabase harus dilakukan di lingkungan terisolasi. Jangan memakai data pelanggan asli.

## Lisensi dan atribusi

LaundryHub dikembangkan untuk kebutuhan prototype dan demonstrasi tim A26-CS069 pada Program Asah 2026.
