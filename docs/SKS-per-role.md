# Spesifikasi Kebutuhan Sistem per Role

Dokumen ini menjelaskan perilaku LaundryHub yang berlaku pada source code saat ini. Isinya menjadi acuan untuk pengembangan, pengujian, dan demo. Dokumen ini tidak menggantikan pengujian database terisolasi.

## 1. Peran dan akun

LaundryHub memiliki tiga peran:

| Peran | Kode | Cara akun dibuat | Ringkasan akses |
|---|---|---|---|
| Owner | `owner` | Bootstrap sekali di `/register-owner` memakai `OWNER_SETUP_KEY`, atau data dummy. Hanya boleh ada satu owner. | Dashboard, melihat semua pesanan secara read-only, mengelola layanan, melihat daftar operasional dan menambah akun karyawan. |
| Karyawan | `employee` | Dibuat oleh owner dari menu Karyawan. | Mengelola pelanggan, membuat dan mengubah pesanan, memperbarui status, mencatat pembayaran. |
| Pelanggan | `customer` | Daftar sendiri di `/register` dengan email dan kata sandi atau Google, atau dibuat karyawan dari menu Pelanggan. | Melihat layanan aktif, pesanan miliknya sendiri, riwayat status, pembayaran, dan profilnya. |

Aturan akun:

- Akun baru yang dibuat tanpa penetapan role khusus mendapat role `customer` lewat trigger `handle_new_user()`. Trigger tidak pernah membaca role dari metadata pengguna. Role elevated hanya ditetapkan lewat proses server-side yang berwenang.
- Satu owner dijaga oleh pengecekan server dan unique partial index `profiles_single_owner_idx` pada `profiles (role) WHERE role = 'owner'`.
- `/register` terbuka untuk publik tetapi hanya membuat akun `customer`. `/register-owner` hanya aktif jika belum ada owner dan kode setup server cocok. Jika `OWNER_SETUP_KEY` belum diisi minimal 32 karakter, halaman setup owner menolak proses.
- Google OAuth disediakan untuk customer. Owner dan karyawan tetap login dengan email dan kata sandi. Route callback menolak sesi Google untuk role selain `customer` lalu membersihkan sesinya.
- Semua pengguna dapat meminta tautan reset password di `/forgot-password`. Respons permintaan reset selalu generik agar tidak membocorkan apakah email terdaftar. Tautan reset diproses lewat `/auth/callback` lalu `/reset-password`.
- Saat owner membuat akun karyawan atau karyawan membuat akun pelanggan, server membuat kata sandi sementara acak. Kata sandi sementara ditampilkan satu kali kepada pembuat akun untuk disampaikan kepada pemilik akun.
- Pengguna tidak dapat mengubah role miliknya sendiri. Role ditetapkan oleh administrator atau proses server yang berwenang.
- Semua pengguna dapat memperbarui nama lengkap, nomor telepon, dan kata sandinya sendiri dari halaman Profil. Perubahan kata sandi memerlukan kata sandi saat ini, kata sandi baru minimal 8 karakter dan maksimal 72 karakter, serta konfirmasi kata sandi baru.

## 2. Matriks hak akses

Keterangan: Ya berarti tersedia di UI dan server function. Tidak berarti tidak tersedia untuk peran tersebut. Terbatas berarti ada pembatasan data atau aksi.

| Kemampuan | Owner | Karyawan | Pelanggan |
|---|---|---|---|
| Login dan logout | Ya | Ya | Ya |
| Login dengan Google | Tidak disarankan, tetap email/password | Tidak disarankan, tetap email/password | Ya |
| Daftar mandiri di `/register` | Tidak, hanya bootstrap owner sekali di `/register-owner` | Tidak, dibuat owner | Ya |
| Lupa dan reset kata sandi lewat email | Ya | Ya | Ya |
| Melihat dan memperbarui profil sendiri | Ya | Ya | Ya |
| Mengubah kata sandi sendiri | Ya | Ya | Ya |
| Melihat dashboard operasional | Ya | Tidak | Tidak |
| Melihat beranda ringkasan | Ya, dashboard | Ya, ringkasan pesanan | Ya, pesanan aktif atau terakhir dan katalog layanan |
| Melihat daftar pesanan | Ya, semua pesanan, read-only | Ya, semua pesanan | Terbatas, hanya pesanan sendiri |
| Mencari dan memfilter pesanan berdasarkan status, teks, dan tanggal | Ya | Ya | Tidak |
| Melihat detail pesanan, item, riwayat status, dan pembayaran | Ya, read-only | Ya, dapat dikelola | Terbatas, hanya pesanan sendiri dan read-only |
| Membuat pesanan walk-in | Tidak | Ya | Tidak |
| Mengubah pelanggan, estimasi selesai, catatan, atau item pesanan | Tidak | Terbatas | Tidak |
| Memperbarui status pesanan | Tidak | Ya | Tidak |
| Mencatat pembayaran | Tidak | Ya | Tidak |
| Melihat katalog layanan aktif | Ya | Ya | Ya |
| Menambah dan mengubah layanan | Ya | Tidak | Tidak |
| Melihat daftar pelanggan | Tidak | Ya | Tidak |
| Membuat akun pelanggan | Tidak | Ya | Tidak |
| Melihat daftar owner dan karyawan | Ya | Tidak | Tidak |
| Menambah akun karyawan | Ya | Tidak | Tidak |
| Menggunakan chatbot LaundryHub Assistant | Tidak | Ya | Ya |
| Melihat prediksi jumlah pesanan | Ya | Ya, versi ringkas | Tidak |
| Melihat perkiraan waktu penyelesaian saat membuat pesanan | Tidak | Ya | Tidak |

Pembatasan akses tidak hanya bergantung pada navigasi UI. Server function memeriksa sesi dan role, sedangkan migrasi database membatasi RLS, hak akses tabel, dan RPC. Pemeriksaan keamanan aktual tetap harus diuji pada database terisolasi.

## 3. Kebutuhan fungsional per role

### 3.1 Owner

1. Login dan sesi
   - Owner dapat login dengan email dan kata sandi.
   - Jika profil tidak ditemukan, login ditolak dan sesi dibersihkan.
   - Navigasi owner berisi Dashboard, Pesanan, Layanan, Karyawan, dan Profil.

2. Dashboard
   - Menampilkan metrik total pesanan, pendapatan total, pesanan aktif, serta jumlah pesanan belum lunas beserta sisa tagihannya.
   - Menampilkan kartu prediksi jumlah pesanan. Jika layanan prediksi tidak aktif, kartu menampilkan pesan bahwa prediksi belum dapat dimuat dan tombol coba lagi.
   - Menampilkan tren pesanan diterima dan pendapatan pembayaran harian, distribusi status pesanan, layanan terlaris, dan daftar pesanan terbaru.

3. Pesanan
   - Owner dapat melihat seluruh pesanan.
   - Owner dapat mencari pesanan berdasarkan kode, nama, atau telepon, lalu memfilter status dan rentang tanggal.
   - Tanpa filter status, owner melihat tampilan pesanan dalam proses dan selesai secara terpisah.
   - Detail pesanan owner bersifat read-only. Owner dapat melihat pelanggan, karyawan, item, total, riwayat status, ringkasan pembayaran, dan riwayat pembayaran, tetapi tidak melihat atau menjalankan aksi ubah status, ubah detail, atau catat pembayaran.

4. Layanan
   - Owner dapat melihat semua layanan, termasuk layanan nonaktif.
   - Owner dapat menambah layanan dengan nama, deskripsi opsional, satuan `kg`, `pcs`, atau `pasang`, harga lebih besar dari nol dengan presisi dua desimal, dan status aktif.
   - Owner dapat mengubah nama, deskripsi, satuan, harga, dan status aktif layanan.
   - Perubahan tarif dan status layanan hanya berlaku untuk pesanan baru. Pesanan lama tetap memakai nama, satuan, dan harga yang tersimpan saat item pesanan dibuat.

5. Akun operasional
   - Owner dapat melihat daftar owner dan karyawan beserta informasi akun dan status aktifnya.
   - Owner dapat menambah akun karyawan dengan nama lengkap, email, dan nomor telepon opsional.
   - Akun karyawan baru dibuat dengan role `employee`. Sistem menampilkan kata sandi sementara satu kali.
   - Saat ini belum ada aksi ubah data, nonaktifkan, atau hapus akun operasional dari halaman Karyawan.

6. Profil
   - Owner dapat mengubah nama lengkap dan nomor telepon serta mengganti kata sandi sendiri.

### 3.2 Karyawan

1. Beranda
   - Menampilkan ringkasan jumlah total pesanan, pesanan yang sedang diproses, dan pesanan selesai.
   - Menampilkan daftar pesanan terbaru.
   - Menampilkan kartu ringkas prediksi jumlah pesanan besok. Jika layanan prediksi tidak aktif, kartu menampilkan status belum dapat dimuat.

2. Pelanggan
   - Karyawan dapat melihat daftar pelanggan dan mencari berdasarkan nama atau telepon.
   - Karyawan dapat membuat akun pelanggan baru dengan nama lengkap, email, dan nomor telepon opsional.
   - Akun yang dibuat mendapat role `customer`. Kata sandi sementara ditampilkan satu kali dan dapat disalin. Setelah akun dibuat, karyawan dapat langsung membuka alur buat pesanan.

3. Daftar pesanan
   - Karyawan dapat melihat seluruh pesanan dengan pencarian kode, nama, atau telepon, filter status, dan filter rentang tanggal.
   - Daftar menggunakan pagination. UI menampilkan 8 pesanan per halaman. Server membatasi ukuran halaman maksimal 50.
   - Karyawan dapat membuka detail pesanan dan membuat pesanan baru.

4. Membuat pesanan walk-in
   - Pesanan dibuat melalui tiga langkah: pilih pelanggan, tambah layanan, lalu konfirmasi.
   - Pelanggan harus dipilih dari daftar akun dengan role `customer`.
   - Layanan yang dapat dipilih hanya layanan aktif. Setiap item memiliki UUID layanan dan jumlah positif dengan kelipatan 0,01, maksimal 100.000. Server menerima 1 sampai 50 item.
   - Jika layanan yang sama ditambahkan lagi di UI, jumlahnya digabung pada item yang sudah ada.
   - Estimasi selesai bersifat opsional. Catatan maksimal 1000 karakter.
   - Sistem menghitung total di server berdasarkan harga layanan saat transaksi dan menyimpan snapshot nama layanan, satuan, harga satuan, jumlah, dan total baris. Total pesanan adalah jumlah total baris yang dibulatkan ke dua desimal.
   - Pesanan baru dibuat dengan status `received` dan riwayat status awal.
   - Jika semua layanan yang ditambahkan didukung model perkiraan waktu, UI menampilkan perkiraan waktu penyelesaian. Perkiraan ini bersifat bantuan dan tidak mengisi otomatis field estimasi selesai.
   - Pembuatan pesanan dan item dijalankan sebagai satu transaksi RPC. Jika salah satu item tidak valid, pesanan tidak boleh tersimpan sebagian.

5. Detail dan perubahan pesanan
   - Karyawan dapat melihat dan mengubah pelanggan, estimasi selesai, catatan, dan daftar layanan selama pesanan belum selesai.
   - Pesanan berstatus `completed` tidak dapat diubah detail maupun statusnya.
   - Jika sudah ada pembayaran pada pesanan, layanan, jumlah, dan total tidak dapat diubah. Pelanggan masih dapat diganti ke akun dengan role `customer`, dan estimasi selesai serta catatan masih dapat diperbarui selama pesanan belum selesai.
   - Pelanggan pengganti harus memiliki role `customer`.
   - Perubahan detail dan item dijalankan dalam satu transaksi. Jika perubahan item gagal, total dan daftar item lama tidak boleh berubah sebagian.

6. Status pesanan
   - Status hanya dapat maju satu langkah secara berurutan.
   - Setiap perubahan status dicatat di riwayat status dengan waktu perubahan dan pengguna yang mengubah.
   - Saat status menjadi `completed`, waktu selesai dicatat.

7. Pembayaran
   - Karyawan dapat mencatat pembayaran bertahap selama masih ada sisa tagihan.
   - Nominal harus positif, maksimal sebesar sisa tagihan, dan memiliki presisi dua desimal.
   - Metode pembayaran yang didukung adalah `cash` (Tunai), `transfer` (Transfer), dan `qris` (QRIS).
   - Nomor referensi opsional maksimal 100 karakter. Catatan opsional maksimal 1000 karakter.
   - UI menampilkan total tagihan, jumlah yang sudah dibayar, sisa tagihan, status pembayaran (`unpaid`, `partial`, atau `paid`), dan riwayat pembayaran.
   - Aplikasi belum menyediakan aksi ubah atau hapus pembayaran.

8. Layanan dan profil
   - Karyawan dapat melihat layanan aktif yang tersedia untuk pesanan baru.
   - Karyawan tidak dapat menambah atau mengubah layanan.
   - Karyawan dapat memperbarui profil dan kata sandinya sendiri.

9. Chatbot
   - Karyawan dapat membuka LaundryHub Assistant dari halaman aplikasi.
   - Chatbot memberikan panduan operasional dan tidak mengakses data pesanan pribadi pelanggan secara real-time.
   - Pesan dibatasi 1000 karakter. Jika layanan AI tidak dapat dihubungi, UI menampilkan pesan kegagalan dan opsi mencoba lagi.

### 3.3 Pelanggan

1. Beranda
   - Menampilkan pesanan aktif terbaru. Jika tidak ada pesanan aktif, beranda menampilkan pesanan terakhir. Jika belum ada pesanan, tampil ajakan menyerahkan cucian ke karyawan di lokasi laundry.
   - Menampilkan kartu ringkas pesanan berisi kode, status, status pembayaran, estimasi selesai jika ada, dan total.
   - Menampilkan katalog layanan aktif beserta satuan, harga, dan deskripsi. Pelanggan tidak dapat membuat pesanan sendiri dari aplikasi.

2. Pesanan saya
   - Pelanggan hanya dapat melihat pesanan yang terkait dengan akunnya.
   - Pelanggan dapat membuka detail pesanan untuk melihat item, total, riwayat status, ringkasan pembayaran, dan riwayat pembayaran secara read-only.
   - Pelanggan tidak dapat mengubah pesanan, status, atau pembayaran.

3. Chatbot
   - Pelanggan dapat membuka LaundryHub Assistant untuk informasi layanan, harga, prosedur walk-in, dan cara memeriksa status cucian.
   - Chatbot tidak membuka data pesanan pribadi pelanggan. Pengguna diarahkan ke halaman Pesanan saya untuk mengecek status pesanan miliknya.

4. Profil
   - Pelanggan dapat memperbarui nama lengkap, nomor telepon, dan kata sandi sendiri.

OAuth Google dan pengiriman email reset membutuhkan konfigurasi Supabase Dashboard, Google Cloud Console, dan SMTP. Detailnya ada di [panduan-penggunaan.md](panduan-penggunaan.md).

## 4. Alur status pesanan

Urutan status yang berlaku:

| Urutan | Kode | Label UI | Keterangan |
|---|---|---|---|
| 1 | `received` | Diterima | Status awal saat pesanan dibuat. |
| 2 | `washing` | Dicuci | Dapat dicapai hanya dari `received`. |
| 3 | `drying` | Dikeringkan | Dapat dicapai hanya dari `washing`. |
| 4 | `ironing` | Disetrika | Dapat dicapai hanya dari `drying`. |
| 5 | `completed` | Selesai | Dapat dicapai hanya dari `ironing`. Pesanan terkunci. |

Aturan tambahan:

- Status tidak boleh melompati langkah dan tidak boleh mundur.
- Pesanan `completed` tidak dapat diubah status atau detailnya.
- Riwayat status tidak boleh dimanipulasi langsung melalui Supabase Data API. Penulisan riwayat terjadi lewat RPC transaksi yang memeriksa role dan urutan status.

## 5. Aturan transaksi dan pembayaran

1. Konsistensi total pesanan
   - Total setiap baris adalah jumlah dikali harga satuan yang di-snapshot saat item dibuat, dibulatkan ke dua desimal.
   - Total pesanan dihitung server dari seluruh item, bukan dari nilai kiriman klien.
   - Pembuatan pesanan, penggantian item, perubahan status, dan pencatatan pembayaran dijalankan lewat RPC PostgreSQL agar perubahan beberapa tabel terjadi atomik.

2. Pembatasan perubahan
   - Pesanan selesai tidak dapat diubah.
   - Setelah pembayaran tercatat, item, jumlah, dan total tidak dapat diubah agar nominal tagihan tetap konsisten. Pelanggan masih dapat diganti ke akun dengan role `customer`.
   - Perubahan tarif layanan oleh owner tidak mengubah total pesanan yang sudah ada.

3. Pembayaran
   - Pembayaran harus lebih besar dari nol dan tidak boleh melebihi sisa tagihan.
   - Penghitungan sisa tagihan dilakukan di server berdasarkan total pesanan dan jumlah seluruh pembayaran.
   - RPC pembayaran mengunci baris pesanan sebelum menghitung sisa tagihan, sehingga dua permintaan pembayaran bersamaan pada pesanan yang sama diproses berurutan dan tidak boleh menyebabkan overpayment.
   - Status pembayaran diturunkan dari perbandingan jumlah pembayaran dengan total tagihan: belum ada pembayaran (`unpaid`), sebagian (`partial`), atau lunas (`paid`).
   - Tidak ada jalur UI untuk mengubah atau menghapus pembayaran yang sudah tercatat.

## 6. Layanan, prediksi, dan chatbot

1. Layanan
   - Satuan layanan yang didukung: `kg`, `pcs`, dan `pasang`.
   - Harga harus lebih besar dari nol dan maksimal 9.999.999.999,99 dengan presisi dua desimal.
   - Layanan nonaktif tidak muncul untuk pesanan baru dan katalog pelanggan, tetapi tetap terlihat oleh owner.

2. Prediksi jumlah pesanan
   - Layanan forecasting berjalan terpisah di port 8000 dan mengambil data pesanan dari Supabase.
   - Dashboard owner menampilkan perbandingan model Ridge Baseline dan Weighted Ridge beserta hasil prediksi.
   - Beranda karyawan menampilkan versi ringkas prediksi pesanan besok.
   - Jika layanan tidak berjalan atau `FORECASTING_URL` belum dikonfigurasi, kartu prediksi menampilkan status belum tersedia tanpa membuat halaman inti gagal dimuat.
   - Hasil prediksi memakai data historis simulasi. Angka prediksi bukan jaminan jumlah pesanan aktual.

3. Prediksi waktu penyelesaian
   - Dihitung oleh layanan forecasting saat karyawan menambahkan layanan ke pesanan baru.
   - Hanya aktif jika semua nama layanan termasuk dalam daftar layanan yang didukung model.
   - Hasil dapat berupa perkiraan jam dan rentang, peringatan untuk jumlah di luar cakupan data, atau pemberitahuan bahwa estimasi tidak tersedia.
   - Untuk pesanan dengan beberapa layanan, model memakai asumsi layanan terlama dikerjakan bersamaan dan belum tervalidasi untuk kombinasi tersebut. Karyawan tetap harus mengisi dan mengonfirmasi estimasi selesai.
   - Data pelatihan bersifat simulasi, bukan jaminan waktu penyelesaian.

4. Chatbot LaundryHub Assistant
   - Hanya tersedia untuk pengguna login dengan role `customer` atau `employee`.
   - Server aplikasi memvalidasi pesan, memverifikasi role, lalu memanggil layanan FastAPI di port 8001 dengan token layanan internal.
   - Layanan chatbot memakai knowledge base statis, guardrails, rate limit per proses, dan fallback FAQ lokal jika Gemini tidak tersedia atau gagal.
   - Chatbot tidak membaca data pesanan pribadi atau database secara real-time. Pengguna diarahkan ke halaman Pesanan saya untuk cek status.
   - Pesan pengguna dibatasi 1000 karakter.

## 7. Batasan yang diketahui

- Belum ada notifikasi perubahan status untuk pelanggan.
- Belum ada tombol unduh hasil prediksi di aplikasi.
- Perkiraan waktu penyelesaian belum mengisi otomatis field estimasi selesai.
- Belum ada halaman lupa kata sandi atau reset kata sandi mandiri. Reset kata sandi akun dilakukan lewat administrator Supabase.
- Belum ada aksi ubah, nonaktifkan, atau hapus akun karyawan dan pelanggan dari UI. Layanan hanya dapat dinonaktifkan, belum dihapus.
- Belum ada aksi ubah atau hapus pembayaran, pembatalan pesanan, atau pengembalian dana.
- Endpoint `/api/forecast` dan `/api/completion-time` belum memiliki pemeriksaan sesi atau role di kode route. Pembatasan akses endpoint tersebut perlu ditambahkan sebelum deployment publik.
- Catatan feedback UMKM belum tersedia karena sesi demo dan umpan balik UMKM belum dilaksanakan.
- Seluruh perilaku RLS, hak akses RPC, transaksi, dan pembayaran bersamaan belum dibuktikan oleh test lokal tanpa database. Pengujian tersebut wajib dilakukan di database terisolasi.
