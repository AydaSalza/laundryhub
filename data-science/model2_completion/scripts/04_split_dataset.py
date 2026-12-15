
from pathlib import Path
import pandas as pd

BASE = Path(__file__).resolve().parents[2] / "dataset"
RESULTS = Path(__file__).resolve().parents[1] / "results"

RESULTS.mkdir(parents=True, exist_ok=True)

# Membaca dataset hasil preprocessing
df = pd.read_csv(BASE / "model2_completion_dataset.csv")

# Membaca waktu pesanan dari dataset asli
orders = pd.read_csv(BASE / "orders_supabase.csv")

orders["received_at"] = pd.to_datetime(
    orders["received_at"], utc=True, errors="coerce"
)

# Ambil tanggal berdasarkan ID pesanan
date_mapping = orders.set_index("id")["received_at"]

df["received_at"] = df["id"].map(date_mapping)

df["month"] = df["received_at"].dt.month
df["year"] = df["received_at"].dt.year

# Pembagian berdasarkan periode
train = df[
    ((df["year"] == 2025) & (df["month"] == 12)) |
    ((df["year"] == 2026) & (df["month"] <= 8))
].copy()

validation = df[
    (df["year"] == 2026) &
    (df["month"].isin([9, 10]))
].copy()

test = df[
    (df["year"] == 2026) &
    (df["month"] == 11)
].copy()

# Simpan hasil pembagian
train.to_csv(RESULTS / "train.csv", index=False)
validation.to_csv(RESULTS / "validation.csv", index=False)
test.to_csv(RESULTS / "test.csv", index=False)

# Ringkasan hasil
print("=== PEMBAGIAN DATA MODEL 2 ===")
print(f"Training   : {len(train)} data")
print(f"Validation : {len(validation)} data")
print(f"Testing    : {len(test)} data")
print(f"Total      : {len(train) + len(validation) + len(test)} data")

print("\n=== RENTANG PERIODE ===")
for name, data in [
    ("Training", train),
    ("Validation", validation),
    ("Testing", test)
]:
    print(
        f"{name}: "
        f"{data['received_at'].min()} sampai "
        f"{data['received_at'].max()}"
    )

# Validasi agar tidak ada data yang hilang atau tumpang tindih
assert len(train) + len(validation) + len(test) == len(df)
assert not set(train["id"]) & set(validation["id"])
assert not set(train["id"]) & set(test["id"])
assert not set(validation["id"]) & set(test["id"])

print("\nPemeriksaan pembagian data berhasil.")
print("File tersimpan di:", RESULTS)
