
from pathlib import Path
import pandas as pd
import numpy as np

BASE = Path(__file__).resolve().parents[2] / "dataset"

df = pd.read_csv(BASE / "model2_completion_dataset.csv")

print("=== INFORMASI DATASET ===")
print(df.info())

print("\n=== KORELASI FITUR NUMERIK ===")
numeric_cols = [
    "quantity",
    "total_amount",
    "day_of_week",
    "is_weekend",
    "received_hour",
    "completion_hours"
]

print(df[numeric_cols].corr().round(3))

print("\n=== STATISTIK PER LAYANAN ===")
print(
    df.groupby("service_name")["completion_hours"]
    .agg(["count", "mean", "median", "std"])
    .round(2)
    .sort_values("count", ascending=False)
)

print("\n=== BASELINE ESTIMASI SISTEM ===")
error = (
    df["completion_hours"] -
    df["baseline_estimated_hours"]
).abs()

mae = error.mean()
rmse = np.sqrt(
    ((df["completion_hours"] -
      df["baseline_estimated_hours"]) ** 2).mean()
)

print("MAE :", round(mae, 3), "jam")
print("RMSE:", round(rmse, 3), "jam")

print("\n=== PEMERIKSAAN SELESAI ===")