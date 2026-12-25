"""AquaSentry AI — Phase 3 Real Data ML Training Pipeline.

Trains transparent scikit-learn models ONLY on real ingested Andhra Pradesh records
in backend/aquasentry.db and writes verified holdout/CV metrics + artifacts.
"""

from __future__ import annotations

import json
import pickle
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.metrics import accuracy_score, f1_score, mean_absolute_error, r2_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict, KFold

REPO = Path(__file__).resolve().parent.parent
DB = REPO / "backend" / "aquasentry.db"
OUT_DIR = REPO / "backend" / "app" / "ml_models"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def main() -> None:
    conn = sqlite3.connect(DB)

    # 1. Load REAL 593 CGWB Jan 2026 wells + district environment + remote sensing + rainfall
    wells = pd.read_sql_query("""
        SELECT well_id, district, latitude, longitude, water_level_mbgl
        FROM p2_cgwb_wells
        WHERE water_level_mbgl IS NOT NULL AND latitude IS NOT NULL AND longitude IS NOT NULL
    """, conn)
    env = pd.read_sql_query("""
        SELECT district_name AS district, slope_mean_deg, tri_mean_m, sand_pct, silt_pct, clay_pct,
               soc_g_kg, ph_h2o, bulk_density_g_cm3, awc_derived, cropland_pct, forest_pct, water_pct
        FROM p2_district_environment
    """, conn)
    rs = pd.read_sql_query("""
        SELECT district_name AS district, soil_nitrogen_g_kg, et_actual_mm_yr, pet_mm_yr, ndvi_mean
        FROM p2_district_remote_sensing
    """, conn)
    rain = pd.read_sql_query("""
        SELECT district, SUM(rainfall_mm) AS rain_30d_mm, AVG(rh_mean_pct) AS rh_30d_avg, AVG(tmax_c) AS tmax_30d_avg
        FROM p2_district_rainfall_30d
        GROUP BY district
    """, conn)
    sm = pd.read_sql_query("""
        SELECT district, sm_30cm_pct, sm_100cm_pct
        FROM p2_soil_moisture
    """, conn)
    conn.close()

    df = wells.merge(env, on="district", how="left") \
              .merge(rs, on="district", how="left") \
              .merge(rain, on="district", how="left") \
              .merge(sm, on="district", how="left")

    feature_cols = [
        "latitude", "longitude", "slope_mean_deg", "sand_pct", "clay_pct",
        "soc_g_kg", "ph_h2o", "awc_derived", "cropland_pct", "forest_pct",
        "soil_nitrogen_g_kg", "et_actual_mm_yr", "pet_mm_yr", "ndvi_mean",
        "rain_30d_mm", "rh_30d_avg", "tmax_30d_avg", "sm_30cm_pct",
    ]
    df = df.dropna(subset=feature_cols + ["water_level_mbgl"]).reset_index(drop=True)
    X = df[feature_cols].astype(float).values
    y_reg = df["water_level_mbgl"].astype(float).values

    # Evidence-based risk classes: 0 = Shallow (<8 m), 1 = Watch (8–15 m), 2 = High Risk (>=15 m)
    y_cls = np.where(y_reg >= 15.0, 2, np.where(y_reg >= 8.0, 1, 0))
    # Binary high/watch vs shallow is cleaner for imbalanced small tail (>=8 m)
    y_bin = np.where(y_reg >= 8.0, 1, 0)

    # Model A: Random Forest Regressor (predicts expected depth m bgl from spatial/environmental features)
    reg = RandomForestRegressor(n_estimators=200, max_depth=8, random_state=42, n_jobs=-1)
    kf = KFold(n_splits=5, shuffle=True, random_state=42)
    oof_reg = cross_val_predict(reg, X, y_reg, cv=kf)
    reg_mae = float(mean_absolute_error(y_reg, oof_reg))
    reg_r2 = float(r2_score(y_reg, oof_reg))
    reg.fit(X, y_reg)

    # Model B: Random Forest Classifier (binary risk: Watch/High >= 8 m vs Shallow < 8 m)
    clf = RandomForestClassifier(n_estimators=200, max_depth=7, class_weight="balanced", random_state=42, n_jobs=-1)
    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    oof_cls = cross_val_predict(clf, X, y_bin, cv=skf)
    cls_acc = float(accuracy_score(y_bin, oof_cls))
    cls_f1 = float(f1_score(y_bin, oof_cls, zero_division=0))
    clf.fit(X, y_bin)

    importances = sorted(
        [{"feature": f, "importance": round(float(imp), 4)} for f, imp in zip(feature_cols, reg.feature_importances_)],
        key=lambda x: x["importance"],
        reverse=True,
    )

    artifact = {
        "reg_model": reg,
        "clf_model": clf,
        "feature_cols": feature_cols,
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }
    with (OUT_DIR / "gw_models.pkl").open("wb") as f:
        pickle.dump(artifact, f)

    metrics = {
        "trained_at": artifact["trained_at"],
        "samples_used": int(len(df)),
        "districts_covered": int(df["district"].nunique()),
        "class_distribution": {
            "shallow_lt8m": int((y_cls == 0).sum()),
            "watch_8_15m": int((y_cls == 1).sum()),
            "high_risk_ge15m": int((y_cls == 2).sum()),
        },
        "depth_regressor_cv5": {
            "algorithm": "RandomForestRegressor (200 trees, max_depth=8)",
            "target": "CGWB Jan 2026 water_level_mbgl (m bgl)",
            "mae_m": round(reg_mae, 3),
            "r2": round(reg_r2, 3),
        },
        "risk_classifier_cv5": {
            "algorithm": "RandomForestClassifier (balanced, 200 trees, max_depth=7)",
            "target": "Elevated depth risk (>=8 m bgl vs <8 m bgl)",
            "accuracy": round(cls_acc, 3),
            "f1_weighted": round(float(f1_score(y_bin, oof_cls, average="weighted", zero_division=0)), 3),
            "f1_positive": round(cls_f1, 3),
        },
        "top_features": importances[:10],
        "scientific_limitations": [
            "Trained on a single-season official CGWB snapshot (Jan 2026, n=593 wells) joined to district-scale predictors; NOT a multi-year borewell-level time-series forecast.",
            "Predicts spatial groundwater depth tendency and watch/risk screening only — always verify with local field piezometer / pump tests before drilling.",
            "Outputs are strictly labeled 'Model estimate'.",
        ],
    }
    (OUT_DIR / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print("=== PHASE 3 ML TRAINING COMPLETE ===")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
