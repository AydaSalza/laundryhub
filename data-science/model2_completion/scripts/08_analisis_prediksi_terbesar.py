
from pathlib import Path
import numpy as np
import pandas as pd

BASE = Path(__file__).resolve().parents[1]
RESULTS = BASE / "results"

df = pd.read_csv(RESULTS / "testing_predictions.csv")

# Error model dan baseline
df["model_error"] = (
    df["predicted_hours"] - df["completion_hours"]
)
df["model_absolute_error"] = df["model_error"].abs()

df["baseline_error"] = (
    df["baseline_hours"] - df["completion_hours"]
)
df["baseline_absolute_error"] = df["baseline_error"].abs()

# 10 prediksi dengan error terbesar
worst_predictions = df.sort_values(
    "model_absolute_error",
    ascending=False
).head(10)

print("=== 10 PREDIKSI DENGAN ERROR TERBESAR ===")
print(
    worst_predictions[
        [
            "order_code",
            "service_name",
            "completion_hours",
            "predicted_hours",
            "baseline_hours",
            "model_absolute_error",
            "baseline_absolute_error"
        ]
    ].round(3).to_string(index=False)
)

# Perbandingan model dan baseline berdasarkan layanan
comparison = (
    df.groupby("service_name")
    .agg(
        jumlah_data=("id", "count"),
        MAE_model=("model_absolute_error", "mean"),
        MAE_baseline=("baseline_absolute_error", "mean")
    )
    .reset_index()
)

comparison["selisih_MAE"] = (
    comparison["MAE_baseline"] - comparison["MAE_model"]
)

comparison = comparison.sort_values(
    "selisih_MAE",
    ascending=False
)

print("\n=== PERBANDINGAN MODEL DAN BASELINE PER LAYANAN ===")
print(comparison.round(3).to_string(index=False))

comparison.to_csv(
    RESULTS / "model_vs_baseline_by_service.csv",
    index=False
)

print("\nFile tersimpan: model_vs_baseline_by_service.csv")
