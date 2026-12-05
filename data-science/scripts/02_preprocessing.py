from datetime import date, timedelta
from pathlib import Path
import pandas as pd

DATA = Path(__file__).resolve().parents[1] / "dataset"

# Periode Idul Fitri MENGIKUTI data dummy: toko tutup 20-21 Maret 2026.
# (Kalender resmi Idul Fitri 2026 = 21-22 Maret; selisih 1 hari diabaikan karena data sintetis.)
# Hari libur nasional lain tidak dimodelkan karena data dummy tidak punya pola untuk itu.
IDUL_FITRI = [date(2026, 3, 20)]
LIBUR_HARI = 2  # hari pertama + 1 hari sesudahnya tutup

orders = pd.read_csv(DATA / "orders.csv", parse_dates=["received_at", "estimated_done_at", "completed_at"])

# --- pembersihan ringan ---
before = len(orders)
orders = orders.drop_duplicates(subset="id")
orders = orders[orders.quantity > 0]
if orders.quantity.dtype != "float64":                      # jaga-jaga jika terbaca teks "2,5"
    orders["quantity"] = pd.to_numeric(orders.quantity.astype(str).str.replace(",", ".", regex=False))
print(f"Baris pesanan: {before} -> {len(orders)} setelah dibersihkan")

# --- agregasi harian ---
orders["date"] = orders.received_at.dt.normalize()
orders["kg"] = orders.quantity.where(orders.unit == "kg", 0.0)
daily = orders.groupby("date").agg(
    total_orders=("id", "count"),
    total_revenue=("total_price", "sum"),
    total_kg=("kg", "sum"),
    active_customers=("customer_id", "nunique"),
)
daily = daily.reindex(pd.date_range(orders.date.min(), orders.date.max()), fill_value=0)
daily.index.name = "date"
daily = daily.reset_index()

# --- fitur kalender ---
d = daily.date
daily["day_of_week"] = d.dt.dayofweek
daily["is_weekend"] = (daily.day_of_week >= 5).astype(int)
daily["is_month_start"] = (d.dt.day <= 5).astype(int)
daily["month"] = d.dt.month

libur, pra = set(), set()
for lb in IDUL_FITRI:
    libur |= {lb + timedelta(days=i) for i in range(LIBUR_HARI)}
    pra |= {lb - timedelta(days=i) for i in range(1, 15)}
daily["is_holiday_closed"] = d.dt.date.isin(libur).astype(int)
daily["is_pre_lebaran"] = d.dt.date.isin(pra).astype(int)

daily["total_kg"] = daily.total_kg.round(1)
out = DATA / "daily_orders.csv"
daily.to_csv(out, index=False)
print(f"Tersimpan: {out}  ({len(daily)} baris, {daily.date.min().date()} s/d {daily.date.max().date()})")
print(daily.describe().T[["mean", "min", "max"]].round(1))