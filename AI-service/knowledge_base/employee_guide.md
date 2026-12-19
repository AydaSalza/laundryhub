# Panduan Operasional Karyawan (Employee) LaundryHub

## 1. Membuat Akun Pelanggan Baru
1. Buka menu **Pelanggan** (`/app/customers`) di sidebar LaundryHub.
2. Pilih tombol tambah pelanggan baru (mengarah ke halaman pembuatan akun pelanggan `/app/customers/new`).
3. Isi data pelanggan yang diperlukan (nama lengkap, email, nomor telepon jika ada) sesuai prosedur outlet.
4. Simpan akun agar pelanggan dapat dipilih saat pembuatan pesanan dan dapat login untuk memantau pesanannya.

## 2. Mencatat Pesanan Walk-In Baru
1. Buka menu **Buat pesanan** (`/app/orders/new`) di sidebar.
2. Pilih pelanggan yang bersangkutan (atau buat akun pelanggan terlebih dahulu jika belum terdaftar).
3. Tambahkan item layanan sesuai jenis cucian (misalnya Laundry Reguler, Laundry Express, atau Cuci Sepatu) beserta kuantitas (`kg`, `pcs`, atau `pasang`).
4. Periksa kembali rincian item dan total tagihan yang dihitung otomatis oleh sistem, lalu simpan pesanan.
5. Pesanan baru akan berstatus awal **Diterima**.

## 3. Mengelola Detail Pesanan & Memperbarui Status Laundry
1. Buka menu **Pesanan** (`/app/orders`) dan pilih pesanan yang akan diproses (`/app/orders/<id>`).
2. Jika pesanan belum selesai dan belum dibayar/dikunci sesuai aturan bisnis, karyawan dapat memperbarui rincian pesanan sesuai kebutuhan operasional.
3. Perbarui status pengerjaan secara bertahap mengikuti alur:
   **Diterima → Dicuci → Dikeringkan → Disetrika → Selesai**.
4. Pastikan status **Selesai** hanya dipilih ketika cucian benar-benar siap diambil pelanggan, karena pesanan yang sudah selesai tidak dapat dimodifikasi kembali.

## 4. Mencatat Pembayaran Pelanggan
1. Pada halaman detail pesanan (`/app/orders/<id>`), buka bagian pencatatan pembayaran.
2. Pilih metode pembayaran yang digunakan pelanggan: **Tunai**, **Transfer**, atau **QRIS**.
3. Masukkan nominal pembayaran (harus bernilai positif dan tidak melebihi sisa tagihan).
4. Simpan catatan pembayaran. Sistem akan memperbarui status pembayaran pesanan secara otomatis.
5. Catatan: Karyawan tidak dapat menghapus atau memanipulasi riwayat pembayaran secara langsung; pastikan nominal dan metode sudah benar sebelum disimpan.
