
import pandas as pd
from pathlib import Path

# Menentukan lokasi folder dataset
BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "dataset"

# Membaca seluruh dataset
orders = pd.read_csv(DATA_DIR / "orders.csv")
payments = pd.read_csv(DATA_DIR / "payments.csv")
services = pd.read_csv(DATA_DIR / "services.csv")
users = pd.read_csv(DATA_DIR / "users.csv")

# Menyimpan dataset dalam dictionary
datasets = {
    "ORDERS": orders,
    "PAYMENTS": payments,
    "SERVICES": services,
    "USERS": users
}

# Memeriksa setiap dataset
for name, df in datasets.items():
    print("\n" + "=" * 50)
    print(f"DATASET: {name}")
    print("=" * 50)

    print("\nUkuran dataset:")
    print(f"Jumlah baris : {df.shape[0]}")
    print(f"Jumlah kolom : {df.shape[1]}")

    print("\nNama kolom:")
    print(df.columns.tolist())

    print("\nTipe data:")
    print(df.dtypes)

    print("\nMissing values:")
    print(df.isnull().sum())

    print("\nJumlah duplikasi:")
    print(df.duplicated().sum())

    print("\nContoh data:")
    print(df.head())
