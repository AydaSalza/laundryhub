
from pathlib import Path
import pandas as pd

BASE = Path(__file__).resolve().parents[2] / "dataset"

orders = pd.read_csv(BASE / "orders_supabase.csv")

orders["received_at"] = pd.to_datetime(
    orders["received_at"], utc=True, errors="coerce"
)

orders = orders[
    (orders["data_source"] == "historical") &
    (orders["status"] == "completed")
].copy()

orders = orders.dropna(
    subset=["received_at", "completed_at"]
)

orders["completed_at"] = pd.to_datetime(
    orders["completed_at"], utc=True, errors="coerce"
)

orders = orders[
    orders["completed_at"] > orders["received_at"]
].copy()

orders["month"] = orders["received_at"].dt.to_period("M")

print("=== RENTANG DATA ===")
print("Tanggal awal:", orders["received_at"].min())
print("Tanggal akhir:", orders["received_at"].max())
print("Jumlah data:", len(orders))

print("\n=== JUMLAH PESANAN PER BULAN ===")
print(orders.groupby("month").size().to_string())

print("\n=== CEK SELESAI ===")