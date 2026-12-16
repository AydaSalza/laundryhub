from pathlib import Path
import json
import joblib
import sklearn
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.pipeline import Pipeline
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

BASE = Path(__file__).resolve().parents[1]
SRC = BASE / "results"
OUT = BASE / "results_v2"
OUT.mkdir(exist_ok=True)

TARGET = "completion_hours"
CAT = ["service_name"]
NUM = ["day_of_week", "is_weekend", "received_hour_wib"]
FEATURES = CAT + NUM
OLD_FEATURES = ["service_name", "quantity", "total_amount",
                "day_of_week", "is_weekend", "received_hour"]


def load(name):
    d = pd.read_csv(SRC / name)
    t = pd.to_datetime(d["received_at"], utc=True).dt.tz_convert("Asia/Jakarta")
    d["received_wib"] = t
    d["day_of_week"] = t.dt.day_of_week
    d["is_weekend"] = (d["day_of_week"] >= 5).astype(int)
    d["received_hour_wib"] = t.dt.hour
    d["ym"] = t.dt.strftime("%Y-%m")
    return d


def make_pipeline():
    pre = ColumnTransformer([
        ("categorical", OneHotEncoder(handle_unknown="ignore"), CAT),
        ("numerical", "passthrough", NUM),
    ])
    return Pipeline([("preprocessor", pre), ("model", LinearRegression())])


train, val, test = load("train.csv"), load("validation.csv"), load("test.csv")
allx = pd.concat([train, val, test], ignore_index=True)

# 1. Walk-forward
rows, resid = [], []
for m in ["2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10"]:
    tr = allx[allx["ym"] < m]
    te = allx[allx["ym"] == m]
    p = make_pipeline().fit(tr[FEATURES], tr[TARGET]).predict(te[FEATURES])
    e = te[TARGET].to_numpy() - p
    resid.append(e)
    rows.append({"fold": m, "n_train": len(tr), "n_test": len(te),
                 "MAE": round(float(np.abs(e).mean()), 3)})
print("=== WALK-FORWARD MODEL V2 ===")
print(pd.DataFrame(rows).to_string(index=False))
res = np.concatenate(resid)
wf_mae = float(np.abs(res).mean())
print("MAE gabungan:", round(wf_mae, 3))
ref = pd.read_csv(SRC / "walk_forward_comparison_A_D.csv")
ref = ref[ref["Model"].str.startswith("D")].set_index("Fold")["MAE"]
diff = max(abs(r["MAE"] - ref[r["fold"]]) for r in rows)
print("Selisih terbesar dengan model D lama:", round(diff, 6),
      "->", "COCOK" if diff < 0.001 else "TIDAK COCOK")
q10, q90 = np.percentile(res, [10, 90])

# 2. Model final (latih train+validation, uji test)
fit = pd.concat([train, val], ignore_index=True)
final = make_pipeline().fit(fit[FEATURES], fit[TARGET])
pred = final.predict(test[FEATURES])
y = test[TARGET].to_numpy()
mae = mean_absolute_error(y, pred)
rmse = float(np.sqrt(mean_squared_error(y, pred)))
r2 = r2_score(y, pred)
base_mae = mean_absolute_error(y, test["baseline_estimated_hours"])
cover = float(np.mean((y >= pred + q10) & (y <= pred + q90)))
old_pred = joblib.load(SRC / "final_model.joblib").predict(test[OLD_FEATURES])
print("\n=== TEST (n=%d) ===" % len(test))
print("Model v2        MAE/RMSE/R2:", round(mae, 3), round(rmse, 3), round(r2, 3))
print("Model lama      MAE        :", round(mean_absolute_error(y, old_pred), 3))
print("Baseline sistem MAE        :", round(base_mae, 3))
print("Rentang 80%% : prediksi %+.2f s/d %+.2f jam | cakupan di test: %.1f%%"
      % (q10, q90, cover * 100))
tt = test.assign(err=np.abs(y - pred),
                 err_sys=np.abs(y - test["baseline_estimated_hours"]))
print("\n=== PER LAYANAN (test) ===")
print(tt.groupby("service_name").agg(n=("err", "size"), MAE_model=("err", "mean"),
      MAE_sistem=("err_sys", "mean")).round(2).to_string())

# 3. Metadata + artifact
qty = fit.groupby("service_name")["quantity"].agg(["min", "max"])
meta = {
    "model_name": "Model 2 v2 - Completion Time (Linear Regression)",
    "features": FEATURES,
    "timezone_for_time_features": "Asia/Jakarta",
    "services": sorted(fit["service_name"].unique().tolist()),
    "n_per_service": {k: int(v) for k, v in fit["service_name"].value_counts().items()},
    "supported_quantity": {s: {"min": float(r["min"]), "max": float(r["max"])}
                           for s, r in qty.iterrows()},
    "operating_hours_wib": {"min": int(fit["received_hour_wib"].min()),
                            "max": int(fit["received_hour_wib"].max())},
    "interval_80": {"lower_offset_hours": round(float(q10), 3),
                    "upper_offset_hours": round(float(q90), 3)},
    "evaluation": {"test_mae": round(float(mae), 3), "test_rmse": round(rmse, 3),
                   "test_r2": round(float(r2), 3),
                   "walk_forward_mae": round(wf_mae, 3),
                   "baseline_system_test_mae": round(float(base_mae), 3),
                   "interval_80_test_coverage": round(cover, 3)},
    "sklearn_version": sklearn.__version__,
    "trained_on_rows": int(len(fit)),
    "training_period_wib": [str(fit["received_wib"].min()), str(fit["received_wib"].max())],
    "data_disclaimer": ("Dilatih pada data simulasi (dibuat dengan bantuan AI), bukan catatan "
                        "operasional laundry nyata. Estimasi tidak bergantung pada jumlah "
                        "(quantity) karena data tidak memuat hubungan tersebut."),
}
joblib.dump({"model": final, "metadata": meta}, OUT / "completion_model_v2.joblib")
(OUT / "metadata_v2.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False),
                                      encoding="utf-8")
tt[["id", "order_code", "service_name", TARGET]].assign(predicted_hours=pred) \
    .to_csv(OUT / "test_predictions_v2.csv", index=False)

demo = pd.DataFrame([{"service_name": "Bed Cover", "day_of_week": 1,
                      "is_weekend": 0, "received_hour_wib": 14}])
p = float(final.predict(demo[FEATURES])[0])
print("\nContoh: Bed Cover, Selasa 14:00 WIB -> %.1f jam (rentang 80%%: %.1f - %.1f)"
      % (p, max(0, p + q10), p + q90))
print("Tersimpan di:", OUT)
