# LaundryHub

**LaundryHub** adalah aplikasi web terintegrasi untuk membantu pengelolaan operasional laundry dalam satu platform. Aplikasi ini dikembangkan sebagai solusi digital untuk mempermudah pengelolaan pesanan, pemantauan status pengerjaan, pencatatan pembayaran, serta analisis operasional laundry.

LaundryHub memiliki tiga jenis pengguna, yaitu **Owner, Employee, dan Customer**, dengan hak akses dan antarmuka yang disesuaikan berdasarkan peran masing-masing.

---

# Getting Started

## 1. Prerequisites

Periksa instalasi melalui terminal:

```bash
node -v
npm -v
python --version
git --version
```

## 2. Clone Repository

Clone repository LaundryHub:

```bash
git clone <REPOSITORY_URL>
```

Masuk ke direktori project:

```bash
cd laundryhub
```

Install seluruh dependency frontend dan backend JavaScript:

```bash
npm install
```

```bash
npm run build
```

## Layanan prediksi

Kartu "Prediksi Pesanan" memakai layanan Python terpisah. Siapkan sekali:

```powershell
cd forecasting-api
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
cd ..
```

Jalankan di terminal lain selagi aplikasi dipakai:

```bash
npm run forecast
```

Tanpa layanan ini kartu prediksi tetap tampil dengan pesan "Prediksi belum
bisa dimuat" dan tombol "Coba lagi", jadi halaman lain tidak ikut gagal.

---

**LaundryHub – Integrated Laundry Management Platform**