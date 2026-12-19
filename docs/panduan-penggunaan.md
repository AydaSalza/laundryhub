# Panduan Penggunaan LaundryHub

Panduan ini ditujukan untuk pengembang dan penguji yang menjalankan LaundryHub di lingkungan lokal, development, atau testing. Jangan menjalankan perintah migrasi, seed, atau import pada database production.

## 1. Prasyarat

- Node.js 22 atau versi yang kompatibel dengan `package.json`
- npm
- Python 3.10 atau lebih baru jika ingin menjalankan layanan prediksi dan chatbot
- Proyek Supabase untuk development atau testing, termasuk URL proyek, publishable key, secret key, dan connection string PostgreSQL
- Git

## 2. Menyiapkan source code dan environment

1. Pasang dependensi JavaScript dari root repositori:

```bash
npm install
```

2. Salin file contoh environment:

```powershell
Copy-Item .env.example .env
```

Atau di bash atau Git Bash:

```bash
cp .env.example .env
```

3. Isi `.env` di root. Jangan menaruh secret pada variabel yang diawali `VITE_`, karena variabel tersebut dikirim ke browser.

| Variabel | Wajib untuk | Keterangan |
|---|---|---|
| `DATABASE_URL` | Script database dan import | Connection string PostgreSQL. Dipakai oleh `scripts/import-data.mjs`, `db/index.js`, dan script pemeriksaan database. |
| `MIGRATION_DATABASE_URL` | Migrasi dan seed | Connection string untuk `npm run db:migrate`. `scripts/seed.mjs` memakai variabel ini lalu fallback ke `DATABASE_URL`. |
| `VITE_SUPABASE_URL` | Aplikasi dan layanan forecasting | URL proyek Supabase, misalnya `https://<project-ref>.supabase.co`. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Aplikasi | Publishable key Supabase untuk browser dan server. |
| `SUPABASE_SECRET_KEY` | Server, import, forecasting | Secret key untuk operasi admin. Jangan pernah memakai prefix `VITE_`. |
| `FORECASTING_URL` | Endpoint prediksi | Untuk lokal isi `http://127.0.0.1:8000`. Untuk deployment gunakan URL HTTPS yang dapat dijangkau server aplikasi. |
| `AI_SERVICE_URL` | Chatbot | Default lokal `http://127.0.0.1:8001`. |
| `AI_SERVICE_TOKEN` | Chatbot | Token internal acak. Harus sama dengan `AI_SERVICE_TOKEN` di `AI-service/.env`. |
| `LAUNDRYHUB_IMPORT_ENV` | Import `--apply` | Isi hanya dengan `development` atau `test`. Jangan aktifkan untuk production. |
| `APP_URL` | Redirect auth | Origin publik aplikasi tanpa garis miring akhir, misalnya `https://laundryhub.example.com` atau `http://localhost:3000`. Wajib HTTPS untuk host non-localhost dan harus sama dengan domain kanonis. Hanya untuk server. |
| `OWNER_SETUP_KEY` | Bootstrap owner | Kode acak minimal 32 karakter untuk `/register-owner`. Hanya untuk server, jangan memakai prefix `VITE_`. Kosongkan setelah owner pertama dibuat. |

4. Jika ingin memakai chatbot dalam mode Gemini, siapkan juga `AI-service/.env` dari `AI-service/.env.example`. Detail konfigurasi chatbot ada di [AI-service/README.md](../AI-service/README.md). Ringkasnya:

- `AI_SERVICE_TOKEN` wajib diisi dan nilainya sama dengan token di root `.env`.
- `GEMINI_API_KEY` diperlukan untuk mode LLM. Tanpa key, layanan tetap dapat merespons memakai fallback FAQ lokal.
- Jangan menaruh `GEMINI_API_KEY`, `AI_SERVICE_TOKEN`, atau `SUPABASE_SECRET_KEY` di file yang dibagikan atau di variabel `VITE_`.

## 3. Menyiapkan database lokal atau testing

Langkah berikut menulis ke database. Pastikan `MIGRATION_DATABASE_URL` dan `DATABASE_URL` menunjuk ke database development atau testing yang memang boleh diubah.

1. Terapkan seluruh migrasi:

```bash
npm run db:migrate
```

2. Tambahkan tiga layanan awal:

```bash
npm run db:seed
```

Seed hanya berjalan jika tabel `services` masih kosong. Layanan awal yang ditambahkan adalah Laundry Reguler, Laundry Express, dan Cuci Sepatu. Seed tidak membuat akun pengguna.

3. Untuk database testing yang terisolasi, siapkan file `.env.testing` di root yang hanya berisi `MIGRATION_DATABASE_URL` untuk database testing. File ini tidak membaca environment utama. Lalu jalankan:

```bash
npm run db:migrate:testing
```

### Menyiapkan akun owner pertama

Owner pertama dapat dibuat lewat halaman `/register-owner` (tautan `Setup owner pertama` muncul di halaman login selama belum ada owner dan `OWNER_SETUP_KEY` sudah diisi):

1. Isi `OWNER_SETUP_KEY` di `.env` dengan string acak minimal 32 karakter, misalnya hasil `openssl rand -hex 32`.
2. Jalankan aplikasi, buka `/register-owner`, lalu isi data owner dan kode setup.
3. Setelah berhasil, hapus `OWNER_SETUP_KEY` dari environment dan redeploy. Unique partial index `profiles_single_owner_idx` mencegah owner kedua meskipun ada dua permintaan bersamaan.

Alternatif untuk lingkungan development atau testing:

- Impor data dummy yang memuat akun owner dari dataset tim.
- Buat pengguna lewat menu Authentication di Supabase Dashboard, lalu atur baris profil pengguna tersebut di tabel `profiles` menjadi role `owner` dengan prosedur admin lokal.

Setelah owner dapat login, owner dapat membuat akun karyawan dari menu Karyawan. Karyawan dapat membuat akun pelanggan dari menu Pelanggan, atau pelanggan mendaftar sendiri di `/register`.

### Mengaktifkan login Google dan email reset password

Alur OAuth di aplikasi:

1. Tombol Google di `/login` atau `/register` memanggil server function `startGoogleOAuth`.
2. Server membuat URL otorisasi Google dengan PKCE dan cookie httpOnly `lh_oauth_pending`, lalu browser diarahkan ke Google.
3. Google mengembalikan pengguna ke `https://<project-ref>.supabase.co/auth/v1/callback`, lalu Supabase meneruskan ke `https://<domain>/auth/callback`.
4. Route callback menukar authorization code menjadi sesi, memastikan akun Google adalah pelanggan (`customer`), lalu mengarahkan ke `/app`. Akun owner atau karyawan ditolak dan sesinya dibersihkan.

#### Prasyarat production

- Gunakan satu domain kanonis HTTPS, misalnya `https://laundryhub.example.com`. Arahkan HTTP ke HTTPS dan pilih salah satu (`www` atau apex) agar cookie PKCE dan redirect selalu berada di host yang sama.
- `APP_URL` wajib diisi origin HTTPS yang sama persis, tanpa garis miring akhir, path, query, atau hash. Di production nilai seperti `http://...` untuk host selain localhost akan ditolak.
- Variabel Vercel production:
  - `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` dari project Supabase production yang sama.
  - `SUPABASE_SECRET_KEY` hanya di environment server, bukan `VITE_`.
  - `APP_URL=https://<domain>` hanya di environment server, bukan `VITE_`.
  - `OWNER_SETUP_KEY` hanya diisi sementara jika owner pertama belum ada, lalu dihapus setelah owner dibuat.
- Variabel `VITE_*` dibaca saat build. Setelah mengubahnya di Vercel, lakukan build dan deploy ulang.
- Terapkan migration `0020_single_owner_and_oauth_profile.sql` lewat prosedur rilis database yang disetujui sebelum mengandalkan trigger profil OAuth. Jangan menjalankan migration dari mesin lokal ke database production.

#### Google Cloud Console

1. Buka Google Cloud Console, pilih atau buat project, lalu atur **OAuth consent screen**.
2. Isi nama aplikasi, email dukungan, dan email developer. Tambahkan domain aplikasi sebagai authorized domain.
3. Untuk aplikasi eksternal, ubah publishing status menjadi **In production**. Status Testing hanya mengizinkan akun uji yang didaftarkan manual dan bukan untuk pengguna production.
4. Buka **Credentials > Create credentials > OAuth client ID**, pilih tipe **Web application**.
5. Tambahkan **Authorized redirect URI** persis:
   `https://<project-ref>.supabase.co/auth/v1/callback`
6. Salin Client ID dan Client Secret ke Supabase. Jangan menaruh Client Secret Google di repository, Vercel, atau variabel `VITE_`.

#### Supabase Dashboard

1. Buka **Authentication > Providers > Google**, aktifkan provider, lalu tempel Client ID dan Client Secret dari Google Cloud Console.
2. Buka **Authentication > URL Configuration**:
   - **Site URL**: `https://<domain>`
   - **Redirect URLs**: `https://<domain>/auth/callback`
   - Untuk development lokal boleh ditambahkan `http://localhost:3000/auth/callback`. Hindari wildcard di production.
3. Pastikan provider Email aktif, konfirmasi email diatur sesuai kebutuhan, dan SMTP sudah dikonfigurasi agar email verifikasi serta reset password benar-benar terkirim. Tanpa SMTP, tautan hanya tercatat di log Supabase.
4. Periksa rate limit autentikasi dan pertimbangkan CAPTCHA Supabase jika pendaftaran publik ramai.
5. Pastikan site URL dan redirect URL memakai host serta skema yang sama dengan `APP_URL`.

#### Pemeriksaan setelah deploy

- Daftar/masuk dengan akun Google baru: harus masuk ke `/app` dan profilnya ber-role `customer`.
- Masuk dengan akun Google pelanggan yang sudah ada: harus berhasil.
- Coba tombol Google dengan akun owner atau karyawan: harus ditolak dengan pesan bahwa Google hanya untuk pelanggan, dan tidak ada sesi yang tersisa.
- Batalkan consent screen Google: harus kembali ke `/login` dengan notice error.
- Buka `/auth/callback` tanpa code atau dengan code kedaluwarsa: harus diarahkan ke `/login` dengan notice error.
- Verifikasi email pendaftaran biasa dan tautan reset password harus melewati `/auth/callback` lalu menuju tujuan yang benar.
- Setelah logout, akses `/app` harus diarahkan kembali ke `/login`.

Jika muncul `redirect_uri_mismatch`, periksa kembali Authorized redirect URI Google dan Redirect URLs Supabase. Jika callback gagal menukar code, periksa apakah domain yang dibuka pengguna sama persis dengan `APP_URL` dan apakah cookie browser tidak diblokir.

## 4. Mengimpor data dummy opsional

Dataset mentah tidak disertakan di repositori karena folder `data/` masuk `.gitignore`. Jika memakai dataset tim, letakkan file berikut secara lokal:

```text
data/raw/LaundryHub_dataset.xlsx
```

File Excel harus memiliki sheet `users`, `services`, `orders`, dan `payments`.

Script import membutuhkan `.env` dengan `DATABASE_URL`, `VITE_SUPABASE_URL`, dan `SUPABASE_SECRET_KEY`.

1. Periksa dataset tanpa menulis ke database:

```bash
npm run db:import -- --dry-run
```

2. Jika hasil pemeriksaan sudah sesuai, terapkan ke database development atau testing. Di PowerShell:

```powershell
$env:LAUNDRYHUB_IMPORT_ENV = 'development'
npm run db:import -- --apply
```

Di bash:

```bash
LAUNDRYHUB_IMPORT_ENV=development npm run db:import -- --apply
```

Catatan penting:

- Mode default mengimpor sampel: satu owner, tiga karyawan, enam pelanggan, dan maksimal 100 pesanan. Tambahkan `--full` untuk mengimpor seluruh dataset.
- Script menolak `--apply` jika `LAUNDRYHUB_IMPORT_ENV` bukan `development` atau `test`.
- Akun hasil import dibuat dengan kata sandi acak yang tidak dicetak ke terminal. Untuk demo, atur ulang kata sandi akun yang dipakai lewat Supabase Dashboard pada menu Authentication.
- Jangan menuliskan kata sandi akun demo di repositori atau membagikan satu kata sandi bersama ke banyak orang.
- Import menyimpan peta ID di `data/processed/import-map.json` untuk pencocokan data. Folder `data/` tidak ikut ke Git.

## 5. Menjalankan aplikasi

Jalankan aplikasi utama:

```bash
npm run dev
```

Buka URL lokal yang muncul di terminal, biasanya `http://localhost:3000` atau port lain yang ditampilkan Vite. Halaman login tersedia di `/login`, sedangkan area aplikasi ada di `/app`.

Untuk mencoba hasil build produksi secara lokal:

```bash
npm run build
npm start
```

`npm run dev` dan `npm run build` terlebih dahulu menjalankan generator route TanStack.

## 6. Menjalankan layanan prediksi

Layanan prediksi berada di folder `forecasting-api` dan berjalan di port 8000. Layanan ini membaca data pesanan dari Supabase menggunakan `VITE_SUPABASE_URL` dan `SUPABASE_SECRET_KEY` dari root `.env`.

1. Buat virtual environment dan pasang dependensi sekali saja. Di PowerShell:

```powershell
cd forecasting-api
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
cd ..
```

2. Pastikan file model tersedia di `forecasting-api/models/` dan `FORECASTING_URL=http://127.0.0.1:8000` ada di root `.env`.

3. Jalankan layanan di terminal terpisah:

```bash
npm run forecast
```

Tanpa layanan ini, halaman inti tetap dapat dipakai. Kartu prediksi jumlah pesanan menampilkan pesan belum dapat dimuat, dan perkiraan waktu penyelesaian saat membuat pesanan tidak tersedia.

## 7. Menjalankan layanan chatbot

Layanan chatbot berada di folder `AI-service` dan berjalan di port 8001.

1. Buat virtual environment dan pasang dependensi. Di PowerShell:

```powershell
cd AI-service
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
Copy-Item .env.example .env
```

2. Edit `AI-service/.env`:

- Isi `AI_SERVICE_TOKEN` dengan token acak yang sama seperti `AI_SERVICE_TOKEN` di root `.env`.
- Isi `GEMINI_API_KEY` jika ingin memakai Gemini. Tanpa key, chatbot memakai fallback FAQ lokal.
- Nilai lain dapat dibiarkan sesuai default.

3. Kembali ke root lalu jalankan layanan di terminal terpisah:

```bash
npm run ai-service
```

Saat layanan berjalan, dokumentasi Swagger tersedia di `http://127.0.0.1:8001/docs`. Chatbot hanya muncul untuk pengguna login dengan role `customer` atau `employee`.

## 8. Akun contoh untuk demo

Jika memakai dataset sampel tim, akun yang disebut dalam catatan tim antara lain:

| Peran | Contoh email |
|---|---|
| Owner | `owner@laundryhub.demo` |
| Karyawan | `karyawan1@laundryhub.demo` |
| Pelanggan | `agus.hakim35@example.com` |

Akun tersebut hanya tersedia jika dataset sudah diimpor atau akun sudah dibuat di database development. Kata sandi hasil import bersifat acak, sehingga kata sandi perlu diatur ulang lewat Supabase Dashboard sebelum demo. Jangan memakai atau menulis kata sandi bersama di dokumentasi.

## 9. Alur penggunaan aplikasi

### 9.1 Owner

1. Login dengan akun owner.
2. Buka Dashboard untuk melihat total pesanan, pendapatan, pesanan aktif, pesanan belum lunas, prediksi jumlah pesanan, tren harian, distribusi status, layanan terlaris, dan pesanan terbaru.
3. Buka menu Pesanan untuk mencari dan memfilter seluruh pesanan. Semua tampilan owner bersifat read-only.
4. Buka menu Layanan untuk menambah layanan atau mengubah nama, deskripsi, satuan, harga, dan status aktif. Perubahan hanya berlaku untuk pesanan baru.
5. Buka menu Karyawan untuk melihat daftar owner dan karyawan atau menambah akun karyawan. Salin kata sandi sementara saat dialog muncul karena kata sandi tidak ditampilkan lagi setelah dialog ditutup.
6. Buka menu Profil untuk memperbarui data kontak atau mengganti kata sandi.

### 9.2 Karyawan

1. Login dengan akun karyawan.
2. Dari Beranda, lihat ringkasan pesanan dan prediksi ringkas, lalu buka Pesanan atau Buat pesanan.
3. Untuk membuat akun pelanggan baru, buka menu Pelanggan lalu pilih Buat akun. Isi nama lengkap, email, dan nomor telepon opsional. Salin kata sandi sementara satu kali lalu sampaikan kepada pelanggan. Karyawan juga dapat membuat akun pelanggan dari langkah pertama alur buat pesanan.
4. Untuk membuat pesanan walk-in:
   - Buka menu Buat pesanan.
   - Pilih pelanggan.
   - Tambahkan layanan aktif beserta jumlahnya. Jumlah harus lebih besar dari nol dan maksimal 100.000. Jika layanan yang sama ditambahkan lagi, jumlahnya digabung.
   - Isi estimasi selesai dan catatan jika perlu.
   - Periksa perkiraan waktu penyelesaian jika tersedia, lalu lanjut ke konfirmasi.
   - Tekan tombol pembuatan pesanan. Pesanan baru berstatus Diterima dan riwayat status awal tercatat.
5. Untuk memperbarui pesanan:
   - Buka detail pesanan dari daftar.
   - Gunakan tombol lanjut status untuk memajukan status satu langkah sesuai urutan Diterima, Dicuci, Dikeringkan, Disetrika, Selesai.
   - Buka tab Detail untuk mengubah pelanggan, estimasi selesai, atau catatan selama pesanan belum selesai. Item hanya dapat diubah jika belum ada pembayaran.
   - Jika sudah ada pembayaran, layanan, jumlah, dan total tidak dapat diubah. Pelanggan masih dapat diganti ke akun pelanggan lain. Jika pesanan sudah selesai, seluruh detail terkunci.
6. Untuk mencatat pembayaran:
   - Buka tab Pembayaran pada detail pesanan.
   - Pilih Catat pembayaran jika sisa tagihan masih lebih dari nol.
   - Isi nominal yang tidak melebihi sisa tagihan, metode Tunai, Transfer, atau QRIS, lalu isi nomor referensi dan catatan jika perlu.
   - Simpan pembayaran. Ringkasan dan riwayat pembayaran diperbarui otomatis.
7. Karyawan dapat membuka LaundryHub Assistant dari pojok halaman untuk panduan operasional.

### 9.3 Pelanggan

1. Login dengan akun yang dibuatkan karyawan.
2. Beranda menampilkan pesanan aktif atau pesanan terakhir dan daftar layanan aktif beserta harga.
3. Buka menu Pesanan saya untuk melihat seluruh pesanan milik sendiri.
4. Buka detail pesanan untuk melihat item, total, riwayat status, dan riwayat pembayaran secara read-only.
5. Buka LaundryHub Assistant untuk bertanya tentang layanan, harga, prosedur walk-in, atau cara mengecek status cucian. Untuk status pesanan pribadi, pelanggan diarahkan ke halaman Pesanan saya.
6. Buka menu Profil untuk memperbarui nama, nomor telepon, atau kata sandi.

## 10. Pemeriksaan lokal yang aman

Perintah berikut tidak membutuhkan koneksi database:

```bash
npm test
npm run lint
npm run build
```

Test Python dapat dijalankan jika dependensi pengujian sudah terpasang di virtual environment masing-masing layanan:

```powershell
cd AI-service
.\.venv\Scripts\python.exe -m pytest -v
```

```powershell
cd forecasting-api
.\.venv\Scripts\python.exe -m pytest -v
```

Catatan hasil pengujian terbaru dan daftar pengujian yang belum dijalankan ada di [catatan-hasil-uji.md](catatan-hasil-uji.md).

## 11. Masalah umum

| Gejala | Pemeriksaan yang disarankan |
|---|---|
| Login gagal dengan pesan profil tidak ditemukan | Pastikan pengguna ada di Supabase Auth dan memiliki baris di tabel `profiles`. |
| Halaman menampilkan akses ditolak | Pastikan role akun sesuai. Role tidak dapat diubah dari halaman Profil. |
| Kartu prediksi menampilkan layanan belum tersedia | Pastikan `npm run forecast` berjalan, `FORECASTING_URL` benar, model tersedia, dan kredensial Supabase dapat membaca data pesanan. |
| Perkiraan waktu penyelesaian tidak muncul saat membuat pesanan | Pastikan layanan prediksi berjalan. Perkiraan juga tidak muncul jika ada layanan yang belum didukung model. |
| Chatbot gagal dihubungi | Pastikan `npm run ai-service` berjalan, `AI_SERVICE_URL` benar, dan `AI_SERVICE_TOKEN` sama di root `.env` dan `AI-service/.env`. |
| Import menolak mode apply | Isi `LAUNDRYHUB_IMPORT_ENV` dengan `development` atau `test` hanya untuk database yang boleh diubah. |
| Perubahan layanan tidak mengubah total pesanan lama | Ini perilaku yang benar. Pesanan lama memakai snapshot harga saat item pesanan dibuat. |
| Pesanan tidak dapat diubah | Pesanan selesai terkunci. Pesanan yang sudah memiliki pembayaran mengunci layanan, jumlah, dan total, tetapi pelanggan masih dapat diganti. |

## 12. Sebelum deployment

- Jangan menjalankan migrasi, seed, import, atau pengujian yang menulis data ke database production.
- Uji migrasi dan RLS pada database terisolasi yang menyerupai kondisi production.
- Batasi akses endpoint `/api/forecast` dan `/api/completion-time` sebelum aplikasi dibuka untuk publik.
- Pastikan semua secret hanya berada di environment server. Variabel `VITE_*` tidak boleh berisi secret.
- Ganti atau atur ulang kata sandi akun demo sebelum demo publik.
- Siapkan prosedur backup dan rollback database sebelum menerapkan migrasi ke production.
