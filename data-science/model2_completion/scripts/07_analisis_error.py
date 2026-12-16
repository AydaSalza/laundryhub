
from pathlib import Path

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt

BASE = Path(__file__).resolve().parents[1]
RESULTS = BASE / "results"

df = pd.read_csv(RESULTS / "testing_predictions.csv")

# Menghitung kesalahan prediksi
df["error"] = df["predicted_hours"] - df["completion_hours"]
df["absolute_error"] = df["error"].abs()

# Ringkasan keseluruhan
print("=== ANALISIS ERROR MODEL 2 ===")
print("Jumlah data testing:", len(df))
print(f"MAE: {df['absolute_error'].mean():.4f} jam")
print(f"Rata-rata error: {df['error'].mean():.4f} jam")
print(f"Error maksimum: {df['absolute_error'].max():.4f} jam")
print(f"Error minimum: {df['absolute_error'].min():.4f} jam")

# Analisis berdasarkan layanan
service_analysis = (
    df.groupby("service_name")
    .agg(
        jumlah_data=("id", "count"),
        rata_rata_aktual=("completion_hours", "mean"),
        rata_rata_prediksi=("predicted_hours", "mean"),
        MAE=("absolute_error", "mean"),
        error_std=("error", "std")
    )
    .reset_index()
    .sort_values("MAE")
)

service_analysis.to_csv(
    RESULTS / "testing_error_by_service.csv",
    index=False
)

print("\n=== ERROR BERDASARKAN LAYANAN ===")
print(service_analysis.round(3).to_string(index=False))

# Simpan detail error
df.to_csv(
    RESULTS / "testing_predictions_with_error.csv",
    index=False
)

# Visualisasi aktual vs prediksi
plt.figure(figsize=(8, 6))
plt.scatter(
    df["completion_hours"],
    df["predicted_hours"],
    alpha=0.6
)

min_value = min(
    df["completion_hours"].min(),
    df["predicted_hours"].min()
)
max_value = max(
    df["completion_hours"].max(),
    df["predicted_hours"].max()
)

plt.plot(
    [min_value, max_value],
    [min_value, max_value],
    linestyle="--"
)

plt.xlabel("Durasi Aktual (jam)")
plt.ylabel("Durasi Prediksi (jam)")
plt.title("Aktual vs Prediksi Model 2")
plt.tight_layout()
plt.savefig(RESULTS / "actual_vs_predicted.png", dpi=300)
plt.close()

# Distribusi error
plt.figure(figsize=(8, 6))
plt.hist(df["error"], bins=20, edgecolor="black")
plt.axvline(0, linestyle="--")
plt.xlabel("Error Prediksi (jam)")
plt.ylabel("Frekuensi")
plt.title("Distribusi Error Model 2")
plt.tight_layout()
plt.savefig(RESULTS / "error_distribution.png", dpi=300)
plt.close()

# MAE setiap layanan
plt.figure(figsize=(10, 6))
plt.barh(
    service_analysis["service_name"],
    service_analysis["MAE"]
)
plt.xlabel("MAE (jam)")
plt.ylabel("Jenis Layanan")
plt.title("MAE Berdasarkan Jenis Layanan")
plt.gca().invert_yaxis()
plt.tight_layout()
plt.savefig(RESULTS / "mae_by_service.png", dpi=300)
plt.close()

print("\n=== FILE ANALISIS TERSIMPAN ===")
print("testing_error_by_service.csv")
print("testing_predictions_with_error.csv")
print("actual_vs_predicted.png")
print("error_distribution.png")
print("mae_by_service.png")
