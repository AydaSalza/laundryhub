Ringkasan Temuan EDA LaundryHub

Data bersifat sintetis (dummy). Pola di bawah dibuat sengaja untuk demonstrasi alur analisis, bukan temuan bisnis Klinik Laundry yang sebenarnya.

1. Volume dan pertumbuhan. Terdapat 4.602 pesanan (1 Des 2025 - 23 Nov 2026), rata-rata sekitar 13 pesanan per hari (tertinggi 32 pada 9 Nov 2026). Pesanan bulanan naik dari 221 (Des 2025) menjadi 559 (Okt 2026), sekitar 2,5 kali lipat. Data November baru sampai tanggal 23, jadi angkanya (429) tidak bisa dibandingkan langsung dengan bulan penuh; rata-rata hariannya (sekitar 18,7) setara dengan Oktober.

2. Pendapatan. Total nilai pesanan Rp150,3 juta dengan rata-rata Rp32.670 per pesanan. Nilai bulanan naik dari Rp6,9 juta (Des 2025) menjadi Rp17,9 juta (Okt 2026). Kas masuk dari pembayaran tercatat Rp147,2 juta.

3. Layanan terlaris. Cuci Setrika Kiloan paling banyak (31,1% pesanan, 33,9% nilai), disusul Cuci Lipat Kiloan (24,3%) dan Express (10,0% pesanan, tetapi 16,2% nilai karena harganya lebih tinggi). Ketiganya menyumbang 65,4% pesanan dan 69,6% nilai. Layanan kiloan mencakup 75,6% pesanan; layanan satuan seperti bed cover lebih jarang tetapi nilai per pesanannya tinggi.

4. Pola waktu. Sabtu paling ramai (rata-rata 15,3 pesanan/hari), diikuti Minggu dan Senin (sekitar 13,9); Selasa-Rabu paling sepi (sekitar 11,3). Pesanan masuk memuncak pada pukul 09.00-11.00 dan 16.00-18.00 (puncak tertinggi pukul 17.00), dan sepi pada pukul 20.00.

5. Musiman. Pada periode Idul Fitri (sekitar 20-21 Mar 2026) tidak ada pesanan. Dua minggu sebelumnya naik (rata-rata 14,3 pesanan/hari dibanding 10,8 di Februari), lalu turun ke 10,8/hari pada minggu sesudahnya.

6. Pembayaran. 97,8% pesanan (4.501) sudah lunas. Ada 101 pesanan belum dibayar senilai Rp3,1 juta, 55 di antaranya sudah lebih dari 14 hari (Rp1,68 juta) sehingga perlu pengingat tagihan. Metode bayar: tunai 55,5%, QRIS 29,8%, transfer 14,7%.

7. Waktu pengerjaan. 67,8% pesanan selesai tepat waktu, jadi sekitar sepertiga terlambat dari estimasi. Median pengerjaan: 48 jam untuk kiloan reguler, 24 jam untuk express, dan 72 jam untuk sepatu dan gordyn.

8. Pelanggan. Ada 141 pelanggan aktif dengan rata-rata 32,6 pesanan per pelanggan (median 20). Sebanyak 20% pelanggan teratas menyumbang 52,8% nilai belanja, dan 10 teratas menyumbang 25,7%.

9. Pola harian untuk model. Jumlah pesanan harian rata-rata 12,9 (sebaran 2-32). Akhir pekan rata-rata 14,7 pesanan, 2,5 lebih tinggi dari hari kerja; pengaruh awal bulan (+0,6) dan dua minggu sebelum Idul Fitri (+1,4) kecil. Fitur yang paling berkaitan dengan jumlah pesanan adalah tren kenaikan sepanjang tahun (korelasi 0,56).

10. Keterkaitan antarhari. Jumlah pesanan hari ini cukup berkaitan dengan kemarin (autokorelasi 0,32) dan minggu lalu (0,31), sehingga fitur lag layak dipertimbangkan untuk model prediksi.

11. Outlier. Sekitar 3,5% berat cucian dan 4,0% total harga tergolong outlier (aturan 1,5 x IQR), kebanyakan dari layanan Express, Cuci Setrika Kiloan, dan Bed Cover. Nilai tersebut masih wajar untuk laundry sehingga dipertahankan.