
from pathlib import Path

import numpy as np
import pandas as pd

from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.pipeline import Pipeline
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score


# ==========================================
# 1. KONFIGURASI
# ==========================================

BASE = Path(__file__).resolve().parents[1]
RESULTS = BASE / "results"

train = pd.read_csv(RESULTS / "train.csv")
validation = pd.read_csv(RESULTS / "validation.csv")

df = pd.concat([train, validation], ignore_index=True)

df["received_at"] = pd.to_datetime(
    df["received_at"], utc=True, errors="coerce"
)

features = [
    "service_name",
    "quantity",
    "total_amount",
    "day_of_week",
    "is_weekend",
    "received_hour"
]

target = "completion_hours"

# Pastikan data waktu valid
assert df["received_at"].notna().all()
assert df[features + [target]].notna().all().all()

df["period"] = df["received_at"].dt.to_period("M")


# ==========================================
# 2. DEFINISI FOLD
# ==========================================

validation_months = [
    "2026-05",
    "2026-06",
    "2026-07",
    "2026-08",
    "2026-09",
    "2026-10"
]

results = []

print("=== WALK-FORWARD VALIDATION MODEL 2 ===")


# ==========================================
# 3. TRAINING DAN EVALUASI SETIAP FOLD
# ==========================================

for month in validation_months:

    period = pd.Period(month, freq="M")

    fold_train = df[df["period"] < period].copy()
    fold_val = df[df["period"] == period].copy()

    if fold_train.empty or fold_val.empty:
        print(f"Fold {month} dilewati karena data kosong.")
        continue

    preprocessor = ColumnTransformer(
        transformers=[
            (
                "categorical",
                OneHotEncoder(handle_unknown="ignore"),
                ["service_name"]
            ),
            (
                "numerical",
                "passthrough",
                [
                    "quantity",
                    "total_amount",
                    "day_of_week",
                    "is_weekend",
                    "received_hour"
                ]
            )
        ]
    )

    model = Pipeline([
        ("preprocessor", preprocessor),
        ("model", LinearRegression())
    ])

    X_train = fold_train[features]
    y_train = fold_train[target]

    X_val = fold_val[features]
    y_val = fold_val[target]

    model.fit(X_train, y_train)

    predictions = model.predict(X_val)
    baseline = fold_val["baseline_estimated_hours"].to_numpy()

    model_mae = mean_absolute_error(y_val, predictions)
    model_rmse = np.sqrt(mean_squared_error(y_val, predictions))
    model_r2 = r2_score(y_val, predictions)

    baseline_mae = mean_absolute_error(y_val, baseline)
    baseline_rmse = np.sqrt(
        mean_squared_error(y_val, baseline)
    )

    results.append({
        "Fold": month,
        "Train_Size": len(fold_train),
        "Validation_Size": len(fold_val),
        "Model_MAE": model_mae,
        "Model_RMSE": model_rmse,
        "Model_R2": model_r2,
        "Baseline_MAE": baseline_mae,
        "Baseline_RMSE": baseline_rmse,
        "MAE_Improvement": baseline_mae - model_mae
    })

    print(f"\nFold {month}")
    print("Training:", len(fold_train))
    print("Validation:", len(fold_val))
    print(f"Model MAE: {model_mae:.3f}")
    print(f"Baseline MAE: {baseline_mae:.3f}")
    print(f"Model R2: {model_r2:.3f}")


# ==========================================
# 4. SIMPAN HASIL
# ==========================================

results_df = pd.DataFrame(results)

output_path = RESULTS / "walk_forward_validation.csv"
results_df.to_csv(output_path, index=False)

print("\n=== RINGKASAN WALK-FORWARD ===")
print(results_df.round(3).to_string(index=False))

print("\n=== RATA-RATA METRIK ===")
metric_cols = [
    "Model_MAE",
    "Model_RMSE",
    "Model_R2",
    "Baseline_MAE",
    "Baseline_RMSE",
    "MAE_Improvement"
]

print(results_df[metric_cols].mean().round(3))

print("\nHasil tersimpan di:", output_path)
