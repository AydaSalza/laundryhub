
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.pipeline import Pipeline
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

from sklearn.linear_model import LinearRegression
from sklearn.ensemble import (
    RandomForestRegressor,
    ExtraTreesRegressor,
    GradientBoostingRegressor
)

BASE = Path(__file__).resolve().parents[1]
RESULTS = BASE / "results"

# Membaca dataset
train = pd.read_csv(RESULTS / "train.csv")
validation = pd.read_csv(RESULTS / "validation.csv")

# Fitur yang tersedia saat pesanan diterima
features = [
    "service_name",
    "quantity",
    "total_amount",
    "day_of_week",
    "is_weekend",
    "received_hour"
]

target = "completion_hours"

X_train = train[features]
y_train = train[target]

X_val = validation[features]
y_val = validation[target]

# Preprocessing fitur kategorikal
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

# Algoritma yang dibandingkan
models = {
    "Linear Regression": LinearRegression(),

    "Random Forest": RandomForestRegressor(
        n_estimators=300,
        min_samples_leaf=3,
        random_state=42,
        n_jobs=-1
    ),

    "Extra Trees": ExtraTreesRegressor(
        n_estimators=300,
        min_samples_leaf=3,
        random_state=42,
        n_jobs=-1
    ),

    "Gradient Boosting": GradientBoostingRegressor(
        n_estimators=200,
        learning_rate=0.05,
        max_depth=3,
        random_state=42
    )
}

results = []
trained_models = {}

print("=== PELATIHAN DAN EVALUASI MODEL ===")

for name, algorithm in models.items():

    pipeline = Pipeline([
        ("preprocessor", preprocessor),
        ("model", algorithm)
    ])

    pipeline.fit(X_train, y_train)

    predictions = pipeline.predict(X_val)

    mae = mean_absolute_error(y_val, predictions)
    rmse = np.sqrt(mean_squared_error(y_val, predictions))
    r2 = r2_score(y_val, predictions)

    results.append({
        "Model": name,
        "MAE": mae,
        "RMSE": rmse,
        "R2": r2
    })

    trained_models[name] = pipeline

    print(f"\n{name}")
    print(f"MAE  : {mae:.4f} jam")
    print(f"RMSE : {rmse:.4f} jam")
    print(f"R2   : {r2:.4f}")

# Evaluasi baseline estimasi sistem
baseline_predictions = validation["baseline_estimated_hours"]

baseline_mae = mean_absolute_error(y_val, baseline_predictions)
baseline_rmse = np.sqrt(
    mean_squared_error(y_val, baseline_predictions)
)
baseline_r2 = r2_score(y_val, baseline_predictions)

results.append({
    "Model": "Baseline Estimasi Sistem",
    "MAE": baseline_mae,
    "RMSE": baseline_rmse,
    "R2": baseline_r2
})

# Urutkan berdasarkan MAE terkecil
results_df = pd.DataFrame(results)
results_df = results_df.sort_values("MAE").reset_index(drop=True)

results_df.to_csv(
    RESULTS / "validation_model_comparison.csv",
    index=False
)

# Pilih model terbaik dari validation, bukan testing
best_name = results_df.iloc[0]["Model"]

if best_name == "Baseline Estimasi Sistem":
    print("\nBaseline sistem lebih baik daripada seluruh model.")
    print("Belum ada model ML yang mengungguli baseline.")
else:
    best_model = trained_models[best_name]

    joblib.dump(
        best_model,
        RESULTS / "best_model_validation.joblib"
    )

    print("\n=== MODEL TERBAIK ===")
    print("Nama model:", best_name)
    print("Model tersimpan di:", RESULTS / "best_model_validation.joblib")

print("\n=== PERBANDINGAN HASIL VALIDATION ===")
print(results_df.to_string(index=False))

print("\nHasil tersimpan di:", RESULTS)
