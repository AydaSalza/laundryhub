# Catatan Hasil Uji

Dokumen ini mencatat hasil pemeriksaan yang benar-benar dijalankan pada lingkungan lokal tanpa koneksi ke database production. Tanggal pemeriksaan: 19 Desember 2026. Basis source: branch `main` setelah commit `4ec9b451` beserta hardening OAuth production.

## 1. Lingkungan pemeriksaan

- Sistem operasi: Windows, PowerShell
- Node.js: `v24.22.1`
- npm: `11.19.1`
- Python sistem: `3.10.11`
- Virtual environment `forecasting-api/.venv`: tersedia, Python `3.13.9`
- Virtual environment `AI-service/.venv`: tidak tersedia saat pemeriksaan

Catatan: `package.json` mensyaratkan Node.js 22. Pemeriksaan build dan unit test dijalankan dengan Node.js 24.22.1 yang tersedia di lingkungan ini.

## 2. Ringkasan status

| Pemeriksaan | Status | Ringkasan |
|---|---|---|
| Unit test dan static check JavaScript (`npm test`) | PASS | 87 test lulus, 0 gagal, 0 dibatalkan, 0 dilewati. |
| Lint JavaScript (`npm run lint`) | PASS | ESLint selesai tanpa error. |
| Build produksi (`npm run build`) | PASS | Generator route dan Vite build selesai tanpa error. |
| Unit test Python `AI-service` | NOT RUN | `.venv` belum tersedia dan pytest atau FastAPI tidak terpasang di Python global. |
| Unit test Python `forecasting-api` | NOT RUN | `.venv` tersedia, tetapi modul `pytest` tidak terpasang di dalamnya; pytest juga tidak tersedia di Python global. |
| Pengujian database, RLS, RPC, migrasi, dan integrasi | NOT RUN | Tidak dijalankan karena membutuhkan database terisolasi dan menjadi batasan tugas dokumentasi ini. |
| Smoke test Gemini live | NOT RUN | Membutuhkan `GEMINI_API_KEY` dan koneksi ke layanan Gemini. |
| Sesi demo dan feedback UMKM | NOT RUN | Demo UMKM belum dilaksanakan. |

Lint, build, dan unit test yang lulus tidak membuktikan bahwa RLS, hak akses RPC, transaksi PostgreSQL, atau alur pembayaran bersamaan sudah aman di database nyata.

## 3. Detail pengujian lokal

### 3.1 Unit test dan static check JavaScript

Perintah:

```bash
npm test
```

Hasil akhir:

```text
tests 87
pass 87
fail 0
cancelled 0
skipped 0
todo 0
```

File test yang dijalankan:

- `tests/static/order-price-snapshot.test.js`
- `tests/static/security-patterns.test.js`
- `tests/static/testing-migration-config.test.js`
- `tests/unit/app-url.test.js`
- `tests/unit/auth-redirect.test.js`
- `tests/unit/auth-validation.test.js`
- `tests/unit/authz-policy.test.js`
- `tests/unit/forecast-chart.test.js`
- `tests/unit/forecast-sparkline.test.js`
- `tests/unit/money.test.js`
- `tests/unit/pagination.test.js`
- `tests/unit/rpc-error-status.test.js`

Cakupan yang diuji secara lokal:

- Pembulatan uang, perhitungan sisa tagihan, dan format Rupiah.
- Perhitungan offset dan batas ukuran halaman.
- Kebijakan role yang diizinkan.
- Pemetaan kode error SQLSTATE dan error PostgREST ke status HTTP.
- Data grafik prediksi dan sparkline.
- Konfigurasi migration testing.
- Static check yang membaca file source dan migration untuk memeriksa pola seperti urutan migration, pencabutan hak tulis langsung, batas pagination RPC, dan tidak adanya password bersama di source atau script.
- Validasi skema registrasi customer, bootstrap owner, reset password, serta pembuangan field `role` yang disisipkan klien.
- Pembersihan parameter `next` callback auth untuk mencegah open redirect.
- Validasi `APP_URL`: HTTPS untuk host non-loopback, tanpa path/query/hash/kredensial, dan fallback localhost hanya untuk development/testing.
- Static check migration `0020_single_owner_and_oauth_profile.sql`: unique partial index owner, trigger selalu membuat role `customer`, kode setup owner dibandingkan constant-time, dan cookie recovery `httpOnly`.
- Static check hardening OAuth: cookie `Secure` mengikuti HTTPS, header respons `no-store`, penanda OAuth httpOnly, pembatasan callback hanya untuk role `customer`, dan pembersihan sesi yang ditolak.
- Static check bahwa file migration dan script tidak memuat password bersama yang diketahui.

Batas cakupan:

- Static check hanya membaca teks file dan memeriksa pola. Static check tidak mengeksekusi SQL, tidak menguji policy RLS di PostgreSQL, dan tidak membuktikan perilaku `SECURITY DEFINER` pada database nyata.
- Test unit uang dan pagination memakai fungsi murni, bukan query database.
- Test tidak menguji integrasi Supabase Auth, pengiriman cookie, OAuth Google, pengiriman email reset, atau pembuatan akun lewat Admin API.

### 3.2 Lint

Perintah:

```bash
npm run lint
```

Hasil: PASS. ESLint selesai dengan exit code 0 tanpa error.

### 3.3 Build

Perintah:

```bash
npm run build
```

Hasil: PASS. `scripts/generate-routes.mjs` dan `vite build` selesai dengan exit code 0. Build memproses 3537 modul dan menghasilkan output di `.output/`.

Build yang berhasil hanya menunjukkan source dapat dikompilasi. Build tidak menguji koneksi Supabase, migrasi database, RLS, atau transaksi.

### 3.4 Unit test Python

Perintah yang disarankan setelah dependensi terpasang:

```powershell
cd AI-service
.\.venv\Scripts\python.exe -m pytest -v
```

Status: NOT RUN. Saat pemeriksaan, folder `AI-service/.venv` belum ada. Python global juga tidak memiliki `pytest` atau `fastapi`. File test `AI-service/tests/test_chatbot_service.py` tersedia dan dirancang memakai mock provider LLM, tetapi belum dijalankan pada lingkungan ini.

Perintah untuk layanan prediksi:

```powershell
cd forecasting-api
.\.venv\Scripts\python.exe -m pytest -v
```

Status: NOT RUN. `forecasting-api/.venv/Scripts/python.exe` tersedia, tetapi `pytest` tidak terpasang di virtual environment tersebut. File `forecasting-api/tests/test_completion_time_v2.py` tersedia dan berfokus pada model perkiraan waktu penyelesaian. File tersebut belum dijalankan.

Pengujian Python tersebut, walaupun nanti lulus, tetap tidak membuktikan integrasi database atau kualitas layanan live. Test chatbot memakai mock LLM, sedangkan test forecasting berfokus pada model completion time.

## 4. Pengujian yang belum dijalankan

Semua item berikut berstatus NOT RUN.

### 4.1 Database dan migrasi

- Menjalankan `npm run db:migrate` pada database PostgreSQL kosong atau salinan staging.
- Menjalankan `npm run db:migrate:testing` dengan `.env.testing` yang terisolasi.
- Menjalankan `npm run db:seed` dan memeriksa hasil tiga layanan awal.
- Menjalankan `npm run db:test` untuk menguji koneksi database.
- Memastikan seluruh migrasi `0000` sampai `0019` dapat diterapkan berurutan tanpa error pada database baru dan database dengan data existing.
- Menguji kompatibilitas data existing terhadap constraint dan perubahan hak akses dari migration `0014` sampai `0019`.

### 4.2 Import data

- `npm run db:import -- --dry-run`: tidak dijalankan karena dataset `data/raw/LaundryHub_dataset.xlsx` tidak tersedia di repositori dan kredensial database tidak dipakai pada tugas ini.
- `npm run db:import -- --apply`: membutuhkan dataset, database development atau testing, `SUPABASE_SECRET_KEY`, dan `LAUNDRYHUB_IMPORT_ENV`.
- Verifikasi bahwa password acak hasil import tidak dapat diketahui dari log atau source.
- Verifikasi idempotensi import terhadap data yang sudah ada.

### 4.3 RLS dan hak akses PostgreSQL

- Pengujian SELECT, INSERT, UPDATE, dan DELETE langsung melalui Supabase Data API untuk role `anon`, `authenticated`, `owner`, `employee`, dan `customer`.
- Verifikasi bahwa employee tidak dapat melewati aturan bisnis dengan menulis langsung ke tabel `orders`, `order_items`, `payments`, dan `order_status_history`.
- Verifikasi RPC internal `lh_assert_employee`, `lh_order_total`, `lh_insert_order_items`, dan `lh_prepare_order_items` tidak dapat dipanggil langsung oleh role `authenticated`.
- Verifikasi `GRANT EXECUTE` dan `REVOKE EXECUTE` pada fungsi bisnis dan helper internal.
- Verifikasi perilaku `SECURITY DEFINER`, `search_path`, `auth.uid()`, dan pemeriksaan role terhadap nilai NULL.
- Verifikasi `profiles_insert_self` dan policy profil lainnya tidak mengizinkan pengguna menaikkan role sendiri.
- Verifikasi `get_owner_dashboard_data()` menolak pengguna tanpa profil dan pengguna dengan role selain owner.

### 4.4 Transaksi dan konsistensi data

- Pengujian atomik `create_order`: kegagalan salah satu item tidak boleh menyimpan pesanan parsial.
- Pengujian atomik `update_order_details`: kegagalan penggantian item tidak boleh mengubah total atau daftar item sebagian.
- Pengujian `update_order_status`: status harus berurutan, tidak dapat mundur, dan pesanan selesai terkunci.
- Pengujian perubahan pelanggan setelah pembayaran tercatat.
- Pengujian perubahan layanan setelah pembayaran tercatat.
- Pengujian snapshot harga: perubahan tarif layanan tidak boleh mengubah total pesanan lama.
- Pengujian perhitungan total pesanan dan pembulatan pada kombinasi jumlah desimal.
- Pengujian `record_payment` untuk nominal nol, negatif, melebihi sisa tagihan, dan presisi lebih dari dua desimal.
- Pengujian dua permintaan pembayaran bersamaan pada pesanan yang sama untuk memastikan tidak terjadi overpayment.
- Pengujian rollback transaksi ketika terjadi deadlock atau serialization failure.

### 4.5 Integrasi layanan

- Integrasi Supabase Auth: login, logout, cookie sesi SSR, pembuatan akun karyawan dan pelanggan lewat Admin API, serta perubahan kata sandi.
- Integrasi `GET /api/forecast` dengan layanan `forecasting-api` yang membaca data dari database testing.
- Integrasi `POST /api/completion-time` dengan layanan `forecasting-api` untuk berbagai kombinasi layanan, jumlah, dan zona waktu.
- Integrasi `POST /chat` dengan layanan `AI-service` yang berjalan dan token internal yang cocok.
- Smoke test Gemini live dengan `GEMINI_API_KEY` yang valid.
- Pengujian fallback FAQ ketika Gemini tidak dikonfigurasi, timeout, atau mengembalikan error.
- Pengujian rate limit dan guardrails chatbot pada layanan yang berjalan.
- Pemeriksaan endpoint `/api/forecast` dan `/api/completion-time` terkait belum adanya pemeriksaan sesi atau role.
- Pengujian browser end-to-end untuk alur owner, karyawan, dan pelanggan.
- Pemeriksaan performa `npm run perf`; perintah ini membutuhkan aplikasi berjalan dan akun pengujian.

### 4.5 Integrasi layanan

- Registrasi customer email/password dan verifikasi email: NOT RUN. Membutuhkan project Supabase terisolasi, SMTP, dan pengujian browser.
- Login Google end-to-end dan route `/auth/callback`: NOT RUN. Membutuhkan provider Google aktif, redirect URL terdaftar, dan kredensial OAuth.
- Reset password lewat email dan cookie recovery: NOT RUN. Membutuhkan SMTP, template email recovery, dan pengujian browser.
- Bootstrap owner pertama, penolakan owner kedua, dan dua permintaan registrasi owner bersamaan: NOT RUN. Membutuhkan database terisolasi dengan migration `0020_single_owner_and_oauth_profile.sql` diterapkan.
- Akun lama yang dibuat karyawan lalu mencoba daftar atau login Google dengan email sama: NOT RUN. Membutuhkan perilaku Supabase Auth nyata.

### 4.6 Demo dan feedback UMKM

- Demo aplikasi kepada UMKM dan pencatatan feedback belum dilakukan.
- Dokumen `docs/catatan-feedback-umkm.md` belum tersedia.

## 5. Kesimpulan pengujian

Yang sudah terverifikasi:

- Source JavaScript dapat di-lint dan di-build.
- 57 unit test dan static check JavaScript lulus.
- Perhitungan uang, pagination, pemetaan error, kebijakan role, dan helper grafik lolos test lokal.
- Pola keamanan tertentu pada source dan file migration sesuai harapan static check.

Yang belum terverifikasi:

- Keamanan RLS dan hak akses PostgreSQL yang sebenarnya.
- Kebenaran migrasi pada database baru maupun database existing.
- Atomisitas transaksi dan perlindungan overpayment pada database nyata.
- Integrasi Supabase Auth, layanan forecasting, dan layanan chatbot.
- Kualitas jawaban Gemini live, akurasi prediksi pada data operasional nyata, dan pengalaman pengguna akhir.
- Kesesuaian kebutuhan dengan feedback UMKM.

## 6. Langkah pengujian sebelum production

1. Siapkan database PostgreSQL atau proyek Supabase terisolasi. Jangan memakai database production atau data pelanggan asli.
2. Terapkan seluruh migrasi dari nol, lalu ulangi pada salinan skema production yang sudah berisi data uji.
3. Buat akun uji untuk setiap role dan jalankan pengujian positif dan negatif RLS, hak akses tabel, dan RPC.
4. Uji alur transaksi, perubahan pesanan setelah pembayaran, dan pembayaran bersamaan dengan lebih dari satu koneksi.
5. Jalankan aplikasi, layanan forecasting, dan layanan chatbot di lingkungan staging. Uji login, pembuatan akun, pembuatan pesanan, pembayaran, prediksi, dan chatbot.
6. Uji endpoint langsung tanpa sesi dan dengan role yang tidak berhak untuk memastikan pembatasan akses sudah sesuai.
7. Siapkan backup, rencana rollback, dan checklist operasional sebelum menerapkan migrasi ke production.
