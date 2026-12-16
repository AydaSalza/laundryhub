
from pathlib import Path
import pandas as pd

# Lokasi dataset
BASE = Path(__file__).resolve().parents[2] / "dataset"

# Membaca dataset
orders = pd.read_csv(BASE / "orders_supabase.csv")
items = pd.read_csv(BASE / "order_items_supabase.csv")

# Konversi timestamp
for col in ["received_at", "completed_at", "estimated_completed_at"]:
    orders[col] = pd.to_datetime(
        orders[col], utc=True, errors="coerce"
    )

# Filter historical dengan target aktual valid
orders = orders[
    (orders["data_source"] == "historical") &
    (orders["status"] == "completed") &
    orders["received_at"].notna() &
    orders["completed_at"].notna() &
    (orders["completed_at"] > orders["received_at"])
].copy()

# Menghitung durasi aktual
orders["completion_hours"] = (
    orders["completed_at"] - orders["received_at"]
).dt.total_seconds() / 3600

# Menghitung estimasi sistem sebagai baseline
orders["baseline_estimated_hours"] = (
    orders["estimated_completed_at"] - orders["received_at"]
).dt.total_seconds() / 3600


# Mengambil item hanya untuk pesanan historical yang valid
items = items[
    items["order_id"].isin(orders["id"])
][
    ["order_id", "service_name_snapshot", "quantity"]
].copy()

# Menggabungkan baris item dengan layanan yang sama
items = items.groupby(
    ["order_id", "service_name_snapshot"],
    as_index=False
).agg(
    quantity=("quantity", "sum")
)

# Memastikan satu jenis layanan per pesanan historical
assert not items["order_id"].duplicated().any(), (
    "Ditemukan lebih dari satu jenis layanan pada pesanan historical."
)


# Menggabungkan data pesanan dan layanan
df = orders.merge(
    items,
    left_on="id",
    right_on="order_id",
    how="inner",
    validate="one_to_one"
)

# Membuat fitur waktu
df["day_of_week"] = df["received_at"].dt.dayofweek
df["is_weekend"] = (df["day_of_week"] >= 5).astype(int)
df["received_hour"] = df["received_at"].dt.hour

# Menyusun dataset Model 2
dataset = df[[
    "id", "order_code", "received_at",
    "service_name_snapshot", "quantity",
    "total_amount", "day_of_week", "is_weekend", "received_hour",
    "completion_hours", "baseline_estimated_hours"
]].rename(columns={"service_name_snapshot": "service_name"})

# Menyimpan dataset
output = BASE / "model2_completion_dataset.csv"
dataset.to_csv(output, index=False)

# Ringkasan hasil
print("=== PREPROCESSING MODEL 2 SELESAI ===")
print("Jumlah data:", len(dataset))
print("Jumlah kolom:", len(dataset.columns))

print("\nMissing values:")
print(dataset.isna().sum())

print("\nDistribusi target:")
print(dataset["completion_hours"].describe().round(2))

print("\nJumlah pesanan per layanan:")
print(dataset["service_name"].value_counts())

print("\nDataset tersimpan di:", output)
