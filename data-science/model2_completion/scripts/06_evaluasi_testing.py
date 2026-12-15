
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.pipeline import Pipeline
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

BASE = Path(__file__).resolve().parents[1]
RESULTS = BASE / "results"

# Membaca dataset
train = pd.read_csv(RESULTS / "train.csv")
validation = pd.read_csv(RESULTS / "validation.csv")
test = pd.read_csv(RESULTS / "test.csv")

# Gabungkan training dan validation
train_full = pd.concat(
    [train, validation],
    ignore_index=True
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

X_train = train_full[features]
y_train = train_full[target]

X_test = test[features]
y_test = test[target]

# Preprocessing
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

# Model terpilih berdasarkan validation
final_model = Pipeline([
    ("preprocessor", preprocessor),
    ("model", LinearRegression())
])

# Training ulang
final_model.fit(X_train, y_train)

# Prediksi testing
predictions = final_model.predict(X_test)

# Evaluasi model
model_mae = mean_absolute_error(y_test, predictions)
model_rmse = np.sqrt(mean_squared_error(y_test, predictions))
model_r2 = r2_score(y_test, predictions)

# Evaluasi baseline sistem
baseline_predictions = test["baseline_estimated_hours"]

baseline_mae = mean_absolute_error(
    y_test, baseline_predictions
)
baseline_rmse = np.sqrt(
    mean_squared_error(y_test, baseline_predictions)
)
baseline_r2 = r2_score(y_test, baseline_predictions)

# Tabel perbandingan
comparison = pd.DataFrame([
    {
        "Model": "Linear Regression",
        "MAE": model_mae,
        "RMSE": model_rmse,
        "R2": model_r2
    },
    {
        "Model": "Baseline Estimasi Sistem",
        "MAE": baseline_mae,
        "RMSE": baseline_rmse,
        "R2": baseline_r2
    }
])

comparison.to_csv(
    RESULTS / "final_testing_comparison.csv",
    index=False
)

# Simpan model final
joblib.dump(
    final_model,
    RESULTS / "final_model.joblib"
)

# Simpan detail prediksi
prediction_result = test[
    ["id", "order_code", "service_name", "completion_hours"]
].copy()

prediction_result["predicted_hours"] = predictions
prediction_result["baseline_hours"] = baseline_predictions
prediction_result["absolute_error"] = np.abs(
    y_test.to_numpy() - predictions
)

prediction_result.to_csv(
    RESULTS / "testing_predictions.csv",
    index=False
)

print("=== JUMLAH DATA ===")
print("Training + Validation:", len(train_full))
print("Testing:", len(test))

print("\n=== HASIL EVALUASI FINAL TESTING ===")
print(comparison.to_string(index=False))

print("\n=== RATA-RATA PREDIKSI ===")
print(f"Aktual       : {y_test.mean():.2f} jam")
print(f"Model        : {predictions.mean():.2f} jam")
print(f"Baseline     : {baseline_predictions.mean():.2f} jam")

print("\n=== FILE TERSIMPAN ===")
print("Model final:", RESULTS / "final_model.joblib")
print("Perbandingan:", RESULTS / "final_testing_comparison.csv")
print("Detail prediksi:", RESULTS / "testing_predictions.csv")
