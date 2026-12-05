# BACA DATA
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt

pd.set_option("display.max_columns", None)
plt.rcParams["figure.figsize"] = (10, 4)
plt.rcParams["axes.grid"] = True
plt.rcParams["grid.alpha"] = 0.3

from pathlib import Path
DATA_DIR = Path(__file__).resolve().parents[1] / "dataset"   # data-science/dataset/
FIG_DIR = DATA_DIR.parent / "figures"                          # grafik disimpan di data-science/figures/
FIG_DIR.mkdir(exist_ok=True)
_n = 0
def tampil():
    """Simpan grafik aktif sebagai PNG lalu tampilkan."""
    global _n
    _n += 1
    plt.savefig(FIG_DIR / f"eda_{_n:02d}.png", dpi=150, bbox_inches="tight")
    plt.show()

orders   = pd.read_csv(f"{DATA_DIR}/orders.csv", parse_dates=["received_at", "estimated_done_at", "completed_at"])
payments = pd.read_csv(f"{DATA_DIR}/payments.csv", parse_dates=["paid_at"])
users    = pd.read_csv(f"{DATA_DIR}/users.csv", parse_dates=["created_at"], dtype={"phone": str})
services = pd.read_csv(f"{DATA_DIR}/services.csv")

for name, df in [("orders", orders), ("payments", payments), ("users", users), ("services", services)]:
    print(f"{name}: {df.shape[0]} baris, {df.shape[1]} kolom")
print(orders.head())

# PEMERIKSAAN DATA (VALIDASI)
for name, df in [("orders", orders), ("payments", payments), ("users", users), ("services", services)]:
    missing = df.isna().sum()
    print(f"[{name}] ID duplikat: {df['id'].duplicated().sum()} | kolom dengan nilai kosong: {missing[missing > 0].to_dict()}")

print()
print("tipe data orders:")
print(orders.dtypes)

cek = {
    "total_price = quantity x unit_price": np.isclose(orders.total_price, orders.quantity * orders.unit_price).all(),
    "paid_amount = jumlah di payments":
        (payments.groupby("order_id").amount.sum().reindex(orders.id).fillna(0).values == orders.paid_amount.values).all(),
    "tidak ada pembayaran > tagihan": (orders.paid_amount <= orders.total_price).all(),
    "completed_at >= received_at": (orders.completed_at.dropna() >= orders.received_at[orders.completed_at.notna()]).all(),
    "customer_id ada di users": orders.customer_id.isin(users.id).all(),
    "service_id ada di services": orders.service_id.isin(services.id).all(),
    "order_id payments ada di orders": payments.order_id.isin(orders.id).all(),
    "quantity > 0": (orders.quantity > 0).all(),
    "completed_at kosong hanya jika belum selesai": (orders.completed_at.isna() == (orders.status != "selesai")).all(),
}
print(pd.Series(cek, name="lolos?"))

print(orders.describe(include="all").T)

# SIAPKAN DATA GABUNGAN
df = orders.merge(
    services[["id", "name", "category"]].rename(columns={"id": "service_id", "name": "service_name"}),
    on="service_id",
)
df["date"]  = df.received_at.dt.normalize()
df["month"] = df.received_at.dt.to_period("M")
df["dow"]   = df.received_at.dt.dayofweek          # 0 = Senin
df["hour"]  = df.received_at.dt.hour
df["lead_hours"] = (df.completed_at - df.received_at).dt.total_seconds() / 3600
HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
print(df.head(3))

# TREN PESANAN DAN PENDAPATAN
all_days = pd.date_range(df.date.min(), df.date.max())
daily = (df.groupby("date").agg(pesanan=("id", "count"), pendapatan=("total_price", "sum"))
           .reindex(all_days, fill_value=0))

ax = daily.pesanan.plot(alpha=0.35, label="harian")
daily.pesanan.rolling(7, center=True).mean().plot(ax=ax, label="rata-rata 7 hari", linewidth=2)
ax.set_title("Pesanan per hari"); ax.set_xlabel(""); ax.set_ylabel("jumlah pesanan"); ax.legend()
tampil()

monthly = df.groupby("month").agg(pesanan=("id", "count"), pendapatan=("total_price", "sum"))
fig, ax = plt.subplots(1, 2, figsize=(12, 4))
monthly.pesanan.plot.bar(ax=ax[0], color="#1F4E79"); ax[0].set_title("Pesanan per bulan"); ax[0].set_xlabel("")
(monthly.pendapatan / 1e6).plot.bar(ax=ax[1], color="#2E7D32"); ax[1].set_title("Nilai pesanan per bulan (juta Rp)"); ax[1].set_xlabel("")
plt.tight_layout(); tampil()
print(monthly)

# POLA HARI DAN JAM
by_dow = daily.groupby(daily.index.dayofweek).pesanan.mean()
by_dow.index = HARI
by_dow.plot.bar(color="#1F4E79", title="Rata-rata pesanan per hari dalam seminggu")
plt.xlabel(""); plt.xticks(rotation=0); tampil()

df.groupby("hour").size().plot.bar(color="#1F4E79", title="Pesanan masuk per jam")
plt.xlabel("jam"); plt.xticks(rotation=0); tampil()

# LAYANAN
svc = (df.groupby("service_name").agg(pesanan=("id", "count"), pendapatan=("total_price", "sum"))
         .sort_values("pesanan"))
fig, ax = plt.subplots(1, 2, figsize=(12, 4), sharey=True)
svc.pesanan.plot.barh(ax=ax[0], color="#1F4E79", title="Jumlah pesanan"); ax[0].set_ylabel("")
(svc.pendapatan / 1e6).plot.barh(ax=ax[1], color="#2E7D32", title="Nilai pesanan (juta Rp)"); ax[1].set_ylabel("")
plt.tight_layout(); tampil()
print(svc.sort_values("pesanan", ascending=False))

kg = df[df.unit == "kg"]
print("Rata-rata berat per pesanan (kg):", round(kg.quantity.mean(), 2), "| median:", kg.quantity.median())
print("Rata-rata nilai per pesanan (Rp):", round(df.total_price.mean()))
kg.quantity.plot.hist(bins=30, color="#1F4E79", title="Distribusi berat cucian (kg)")
tampil()

# STATUS PESANAN DAN PEMBAYARAN
fig, ax = plt.subplots(1, 3, figsize=(13, 3.5))
df.status.value_counts().reindex(["diterima", "dicuci", "dikeringkan", "disetrika", "selesai"]).plot.bar(ax=ax[0], title="Status pesanan")
df.payment_status.value_counts().plot.bar(ax=ax[1], title="Status pembayaran")
payments.method.value_counts().plot.bar(ax=ax[2], title="Metode bayar")
for a in ax: a.set_xlabel(""); a.tick_params(axis="x", rotation=0)
plt.tight_layout(); tampil()

belum = df[df.payment_status == "belum_bayar"]
print(f"Belum dibayar: {len(belum)} pesanan, total Rp{belum.total_price.sum():,.0f}")

# WAKTU PENGERJAAN
done = df[df.status == "selesai"].copy()
done["tepat_waktu"] = done.completed_at <= done.estimated_done_at
print(f"Selesai tepat waktu: {done.tepat_waktu.mean():.1%}")
done.groupby("service_name").lead_hours.median().sort_values().plot.barh(color="#1F4E79", title="Median lama pengerjaan (jam)")
plt.ylabel(""); tampil()

# 9. PELANGGAN
per_cust = df.groupby("customer_id").agg(pesanan=("id", "count"), belanja=("total_price", "sum"))
print("Jumlah pelanggan aktif:", len(per_cust))
print(per_cust.describe().round(1))
per_cust.pesanan.plot.hist(bins=30, color="#1F4E79", title="Pesanan per pelanggan")
tampil()
print(per_cust.sort_values("belanja", ascending=False).head(10))

# 10. EDA TABEL HARIAN (data untuk model prediksi)
daily_path = DATA_DIR / "daily_orders.csv"
if not daily_path.exists():
    print("daily_orders.csv belum ada. Jalankan 02_preprocessing.py dulu.")
else:
    harian = pd.read_csv(daily_path, parse_dates=["date"])
    buka = harian[harian.is_holiday_closed == 0].copy()   # hari tutup dikeluarkan dari statistik

    print("Ringkasan total_orders (hari buka):")
    print(buka.total_orders.describe().round(1))

    buka.total_orders.plot.hist(bins=20, color="#1F4E79", title="Distribusi jumlah pesanan per hari")
    plt.xlabel("pesanan per hari")
    tampil()

    # rata-rata pesanan menurut kondisi kalender
    kondisi = {"Akhir pekan": "is_weekend", "Awal bulan (tgl 1-5)": "is_month_start",
               "2 minggu sebelum Idul Fitri": "is_pre_lebaran"}
    baris = []
    for nama, kol in kondisi.items():
        baris.append({"kondisi": nama,
                      "rata2 jika ya": buka[buka[kol] == 1].total_orders.mean(),
                      "rata2 jika tidak": buka[buka[kol] == 0].total_orders.mean()})
    banding = pd.DataFrame(baris).set_index("kondisi").round(1)
    banding["selisih"] = (banding["rata2 jika ya"] - banding["rata2 jika tidak"]).round(1)
    print("\nRata-rata pesanan per hari menurut kondisi kalender:")
    print(banding)

    # korelasi fitur kalender dengan jumlah pesanan
    buka["urutan_hari"] = (buka.date - buka.date.min()).dt.days   # penanda tren naik
    fitur = ["urutan_hari", "day_of_week", "is_weekend", "is_month_start", "month", "is_pre_lebaran"]
    korelasi = buka[fitur + ["total_orders"]].corr()["total_orders"].drop("total_orders").sort_values()
    print("\nKorelasi fitur dengan total_orders:")
    print(korelasi.round(2))
    korelasi.plot.barh(color="#1F4E79", title="Korelasi fitur dengan jumlah pesanan harian")
    tampil()

    # tren yang dihaluskan
    seri = harian.set_index("date").total_orders
    ax = seri.plot(alpha=0.25, label="harian")
    seri.rolling(7, center=True).mean().plot(ax=ax, label="rata-rata 7 hari")
    seri.rolling(30, center=True).mean().plot(ax=ax, label="rata-rata 30 hari", linewidth=2)
    ax.set_title("Jumlah pesanan harian dan tren yang dihaluskan")
    ax.set_xlabel("")
    ax.legend()
    tampil()

    # keterkaitan dengan hari sebelumnya (berguna untuk memilih fitur model)
    print(f"\nAutokorelasi lag 1 hari : {seri.autocorr(lag=1):.2f}")
    print(f"Autokorelasi lag 7 hari : {seri.autocorr(lag=7):.2f}")

# CEK OUTLIER
def batas_iqr(s):
    q1, q3 = s.quantile([0.25, 0.75])
    iqr = q3 - q1
    return q1 - 1.5 * iqr, q3 + 1.5 * iqr

kg_only = df[df.unit == "kg"]
ringkas = []
for nama, seri_ in [("quantity (layanan kiloan, kg)", kg_only.quantity), ("total_price (Rp)", df.total_price)]:
    lo, hi = batas_iqr(seri_)
    n_out = int(((seri_ < lo) | (seri_ > hi)).sum())
    ringkas.append({"kolom": nama, "batas atas (IQR)": round(hi, 1), "nilai maks": seri_.max(),
                    "jumlah outlier": n_out, "persen": round(n_out / len(seri_) * 100, 1)})
print("\nRingkasan outlier (aturan 1,5 x IQR):")
print(pd.DataFrame(ringkas).set_index("kolom"))

fig, ax = plt.subplots(1, 2, figsize=(13, 5))
kg_only.boxplot(column="quantity", by="service_name", ax=ax[0], rot=30)
ax[0].set_title("Berat cucian per layanan (kg)")
df.boxplot(column="total_price", by="service_name", ax=ax[1], rot=45)
ax[1].set_title("Total harga per layanan (Rp)")
for a in ax:
    a.set_xlabel("")
plt.suptitle("")
plt.tight_layout()
tampil()

_, hi_harga = batas_iqr(df.total_price)
print("\nLayanan asal pesanan bernilai tinggi (outlier total_price):")
print(df[df.total_price > hi_harga].service_name.value_counts())