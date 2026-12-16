# LaundryHub — Backend Audit & Code-Level Remediation (No Database Access)

Bertindak sebagai Senior Backend Engineer, PostgreSQL Security Engineer, dan Application Security Auditor.

Lakukan audit menyeluruh terhadap backend repository LaundryHub dan perbaiki seluruh bug serta risiko keamanan yang dapat diverifikasi melalui source code.

## 1. Konteks proyek

Repository: `laundryhubeco/laundryhub`

Tech stack:
- React
- TanStack Start
- TanStack Router
- TanStack React Query
- Supabase Authentication
- Supabase PostgreSQL
- Supabase SSR
- PostgreSQL RPC
- Row Level Security (RLS)
- Drizzle ORM

Role:
- owner
- employee
- customer

Business rules:
- Owner memiliki akses dashboard dan data operasional sesuai kewenangannya.
- Owner bersifat read-only untuk transaksi pesanan dan pembayaran.
- Employee dapat mengelola pesanan dan mencatat pembayaran.
- Customer hanya dapat melihat data miliknya sendiri.
- Hanya owner yang dapat mengelola layanan dan akun karyawan.
- Akun baru mendapatkan role customer secara default.

Pertahankan business rules dan kontrak API yang sudah digunakan frontend.

## 2. Batasan paling penting

Pekerjaan ini HARUS dilakukan tanpa mengakses atau mengubah database production.

DILARANG:
- Menjalankan migration.
- Menjalankan `db:push`.
- Menjalankan `db:reset`.
- Menjalankan seed.
- Menjalankan script import data.
- Menjalankan query INSERT, UPDATE, DELETE, DROP, ALTER, TRUNCATE, atau operasi mutasi database lainnya.
- Menghubungkan aplikasi ke Supabase production untuk pengujian.
- Mengubah data pengguna, pesanan, layanan, atau pembayaran.
- Mengubah credential Vercel.
- Mengubah environment variable production.
- Melakukan deployment.
- Melakukan commit atau push tanpa instruksi.

Jangan mencoba mengatasi keterbatasan database dengan menggunakan URL production.

Jika suatu pengujian membutuhkan database, tandai sebagai NOT RUN dan jelaskan kebutuhan infrastrukturnya.

Semua pekerjaan dibatasi pada source code, file migration, static analysis, dan pengujian yang aman tanpa database.

## 3. Audit seluruh backend

Periksa secara menyeluruh:

- `src/lib/api/`
- `src/lib/server/`
- `src/lib/supabase.js`
- `src/lib/server/authz.server.js`
- `lib/supabase-server.js`
- `lib/supabase-admin.js`
- `db/`
- `drizzle/`
- `scripts/`
- `drizzle.config.js`
- `package.json`

Jangan hanya membaca file yang disebutkan. Telusuri seluruh pemanggilan fungsi, hubungan antarserver function, RPC, dan penggunaan database.

Cari:
- Authorization yang tidak konsisten.
- Missing authentication checks.
- Privilege escalation.
- Insecure direct object reference (IDOR).
- Data leakage.
- Validasi input yang tidak lengkap.
- Error handling yang salah.
- Race condition.
- Operasi transaksi yang tidak atomic.
- Query yang tidak efisien.
- Potensi overpayment.
- Potensi manipulasi total pesanan.
- Penggunaan secret di sisi client.
- Duplikasi instance Supabase.
- Penggunaan API yang sudah deprecated.

## 4. Audit dan perbaiki PostgreSQL RPC

Periksa migration:

- `drizzle/0001_tricky_gamma_corps.sql`
- `drizzle/0002_owner_readonly_orders.sql`
- `drizzle/0003_atomic_order_operations.sql`
- `drizzle/0005_harden_order_rpc_boundaries.sql`
- `drizzle/0006_restore_order_rpc_helper_execution.sql`
- `drizzle/0007_freeze_paid_order_totals.sql`
- `drizzle/0009_optimize_rls_and_rpc_plans.sql`

Fokus pada:

### A. Direct database mutation

Periksa apakah employee dapat melewati business rules melalui Supabase Data API secara langsung pada:
- orders
- order_items
- payments
- order_status_history

Evaluasi seluruh RLS policy dan table privileges.

Pastikan operasi transaksi kritis tidak dapat melewati validasi bisnis.

### B. Internal RPC exposure

Periksa:
- `lh_assert_employee`
- `lh_order_total`
- `lh_insert_order_items`
- `create_order`
- `update_order_status`
- `update_order_details`
- `record_payment`

Pastikan helper internal tidak diekspos sebagai endpoint RPC yang dapat dipanggil langsung tanpa otorisasi yang benar.

Periksa penggunaan:
- SECURITY INVOKER
- SECURITY DEFINER
- GRANT EXECUTE
- REVOKE EXECUTE
- search_path
- auth.uid()
- current_user_role()

Jangan mengubah SECURITY INVOKER menjadi SECURITY DEFINER secara sembarangan.

Jika membutuhkan SECURITY DEFINER, pastikan fungsi mempunyai pemeriksaan autentikasi dan otorisasi eksplisit serta menggunakan search_path yang aman.

### C. Dashboard owner

Periksa `get_owner_dashboard_data()`.

Evaluasi pemeriksaan role yang menggunakan:

`current_user_role() <> 'owner'`

Jika memang terdapat celah ketika role bernilai NULL, siapkan perbaikan dengan:

`current_user_role() IS DISTINCT FROM 'owner'`

Pastikan pengguna tanpa profil tidak dapat mengakses data dashboard owner.

### D. Profiles

Periksa policy `profiles_insert_self`.

Pastikan pengguna tidak dapat menaikkan role sendiri menjadi owner atau employee.

Role elevated hanya boleh diberikan melalui proses server-side yang memiliki otorisasi memadai.

## 5. Audit konsistensi transaksi

Periksa alur pembuatan dan perubahan order.

Pastikan:
- Total order konsisten dengan seluruh item.
- Pembuatan order dan item berjalan atomik.
- Perubahan order tidak meninggalkan data parsial.
- Pesanan completed tidak dapat dimodifikasi.
- Pesanan yang telah dibayar tidak dapat mengubah nilai tagihan.
- Riwayat status tidak dapat dimanipulasi langsung.
- Perubahan customer pada pesanan tidak memindahkan kepemilikan riwayat transaksi secara tidak sah.

Periksa alur pembayaran.

Pastikan:
- Pembayaran harus positif.
- Pembayaran tidak boleh melebihi sisa tagihan.
- Tidak ada jalur yang dapat melewati validasi pembayaran.
- Perhitungan pembayaran konsisten.
- Penanganan pembayaran bersamaan dirancang untuk mencegah overpayment.

Perbaiki bagian source code yang dapat diperbaiki tanpa database.

Untuk constraint dan validasi yang membutuhkan perubahan schema, siapkan forward migration baru tanpa menjalankannya.

## 6. Audit server functions dan validasi input

Periksa semua file dalam `src/lib/api/`.

Prioritaskan:
- `orders.server-fns.js`
- `payments.server-fns.js`
- `services.server-fns.js`
- `auth.server-fns.js`
- `dashboard.server-fns.js`

Pastikan:
- Setiap server function memeriksa autentikasi.
- Setiap operasi memeriksa role.
- Customer tidak dapat mengakses data customer lain.
- Input UUID divalidasi.
- String memiliki batas panjang.
- Array memiliki batas jumlah elemen.
- Nilai numerik divalidasi.
- Nilai pembayaran memiliki precision konsisten.
- Pagination memiliki batas maksimum.
- Tanggal divalidasi dengan benar.
- Error tidak membocorkan informasi internal.

Periksa `loadProfiles()` di `orders.server-fns.js`.

Jangan mengubah kegagalan query menjadi hasil kosong secara diam-diam jika hal tersebut dapat menyebabkan data tidak konsisten.

## 7. Audit error handling

Periksa `src/lib/server/rpc.server.js`.

Evaluasi `throwRpcError()`.

Pastikan pemetaan error sesuai dengan jenis kegagalan:
- 400: input tidak valid.
- 401: belum login.
- 403: tidak memiliki izin.
- 404: data tidak ditemukan.
- 409: konflik transaksi.
- 500: kegagalan internal.

Jangan mengirimkan pesan SQL internal, credential, stack trace sensitif, atau detail database kepada frontend.

## 8. Audit Supabase Auth

Periksa:
- `src/lib/supabase.js`
- `lib/supabase-server.js`
- `src/lib/api/auth.server-fns.js`
- `src/lib/server/authz.server.js`

Pastikan:
- Browser client tidak dibuat berulang kali secara tidak perlu.
- Server client menggunakan cookie adapter dengan benar.
- Session tidak diperbarui secara manual tanpa kebutuhan.
- Login dan logout menangani cookie secara konsisten.
- Secret key hanya digunakan di server.
- Tidak ada token autentikasi yang dicatat dalam log.
- Tidak ada session yang dibagikan antarrequest pengguna.

Jangan mengubah implementasi yang sudah benar hanya untuk melakukan refactor.

## 9. Audit script import

Periksa `scripts/import-data.mjs`.

Evaluasi penggunaan password bawaan bersama:

`LaundryHub123!`

Pastikan script tidak secara tidak sengaja membuat akun production menggunakan password yang diketahui bersama.

Jangan menjalankan script import.

Jika ditemukan risiko, perbaiki source code agar script hanya dapat digunakan untuk environment development/testing atau menggunakan mekanisme kredensial sementara yang aman.

## 10. Forward migration

Jika menemukan masalah database yang membutuhkan perubahan schema, buat migration baru setelah `0009`.

Contoh penamaan:
- `0010_harden_transaction_write_access.sql`
- `0011_harden_owner_dashboard_authorization.sql`
- `0012_harden_profile_role_assignment.sql`

Nama tersebut hanya contoh. Tentukan nama dan jumlah migration berdasarkan temuan aktual.

Ketentuan:
- Jangan mengedit migration lama yang mungkin sudah diterapkan.
- Jangan menghapus migration lama.
- Jangan menjalankan migration.
- Jangan menjalankan SQL terhadap database.
- Jangan mengasumsikan kondisi database production sama dengan kondisi migration lokal.
- Pastikan migration memiliki komentar dan penjelasan dampak.
- Jelaskan dependency antara perubahan privilege dan RPC.
- Perhatikan kompatibilitas data existing.

Migration hanya boleh dibuat sebagai file source code untuk direview.

## 11. Testing tanpa database

Tambahkan atau perbaiki pengujian yang tidak memerlukan koneksi database.

Prioritaskan:
- Unit test validasi input.
- Unit test pemetaan error.
- Unit test otorisasi yang dapat diuji dengan mock.
- Unit test perhitungan total pesanan.
- Unit test perhitungan pembayaran.
- Unit test pagination.
- Static checks untuk pola keamanan.
- Pemeriksaan penggunaan secret.
- Pemeriksaan build dan lint.

Gunakan mocking untuk mengisolasi business logic.

Jangan membuat mock yang mengklaim telah membuktikan keamanan RLS atau PostgreSQL RPC.

Untuk pengujian berikut, tandai NOT RUN:
- Pengujian RLS aktual.
- Pengujian GRANT/REVOKE PostgreSQL.
- Pengujian SECURITY DEFINER.
- Pengujian transaksi PostgreSQL.
- Pengujian concurrent payments.
- Pengujian integrasi Supabase Auth.
- Pengujian langsung Supabase Data API.

Jelaskan bahwa pengujian tersebut membutuhkan database terisolasi.

## 12. Validasi akhir

Jalankan hanya perintah yang aman tanpa mengakses database production:

`npm run lint`

`npm run build`

Periksa script dalam package.json terlebih dahulu. Pastikan kedua perintah tersebut tidak memicu migration, seed, atau operasi mutasi database secara tidak sengaja.

Jangan menjalankan script lain sebelum memastikan efeknya.

Jika ada test script, periksa implementasinya sebelum menjalankan.

## 13. Format laporan

Setelah pekerjaan selesai, berikan laporan:

### A. Temuan audit
- Nama bug.
- Severity.
- File terkait.
- Dampak.
- Bukti kode yang menyebabkan masalah.

### B. Perbaikan source code
- File yang diubah.
- Perubahan yang dilakukan.
- Alasan perubahan.
- Dampak terhadap frontend.

### C. Migration baru
- Nama file.
- Tujuan.
- Perubahan privilege, RLS, atau RPC.
- Risiko kompatibilitas.
- Langkah pengujian sebelum deployment.

Tegaskan bahwa migration belum dijalankan.

### D. Hasil testing

Gunakan status:
- PASS
- FAIL
- NOT RUN

Bedakan pengujian unit, static analysis, build, dan pengujian integrasi database.

### E. Remaining risks
Cantumkan masalah yang belum bisa dibuktikan atau diselesaikan tanpa database.

### F. Rekomendasi berikutnya
Berikan langkah yang aman sebelum migration diterapkan ke production.

## 14. Kriteria penyelesaian

Pekerjaan dianggap selesai apabila:
- Seluruh backend telah diaudit.
- Bug yang dapat diperbaiki melalui source code sudah diperbaiki.
- Migration yang diperlukan sudah disiapkan.
- Unit test yang memungkinkan sudah dibuat.
- Lint dan build telah diperiksa.
- Tidak ada operasi terhadap database production.
- Tidak ada migration yang dijalankan.
- Seluruh keterbatasan testing dijelaskan secara jujur.

Jangan menyatakan backend sepenuhnya aman hanya karena lint dan build berhasil.