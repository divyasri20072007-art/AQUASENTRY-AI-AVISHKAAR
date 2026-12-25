"""Phase 3 AI/ML inference service — real scikit-learn models + transparent water/crop scoring."""

from __future__ import annotations

import json
import pickle
from pathlib import Path
from typing import Optional

import numpy as np
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.phase2_entities import (
    APCGWBWell,
    APDistrict,
    APDistrictEnvironment,
    APDistrictRainfall30d,
    APDistrictRemoteSensing,
    APGroundwaterDistrict,
    APIrrigationCoverage,
    APMarketPrice,
    APMITankDistrict,
    APReservoirSnapshot,
    APSoilMoistureDistrict,
    APWeatherForecast,
)
from app.services.phase2.aquaagri_service import CROP_BENCHMARKS

ML_DIR = Path(__file__).resolve().parent.parent.parent / "ml_models"
_CACHE: dict = {}


def _load_bundle():
    if "bundle" not in _CACHE:
        pkl = ML_DIR / "gw_models.pkl"
        if pkl.exists():
            with pkl.open("rb") as f:
                _CACHE["bundle"] = pickle.load(f)
        else:
            _CACHE["bundle"] = None
    return _CACHE["bundle"]


def get_model_status() -> dict:
    mp = ML_DIR / "metrics.json"
    if not mp.exists():
        return {"ready": False, "note": "Run scripts/train_phase3_models.py to train artifacts."}
    return {"ready": True, **json.loads(mp.read_text(encoding="utf-8"))}


def predict_groundwater_risk(db: Session, district: Optional[str] = None) -> dict:
    bundle = _load_bundle()
    q = db.query(APDistrict).order_by(APDistrict.district_name.asc())
    if district and district.strip():
        q = q.filter(APDistrict.district_name.ilike(f"%{district.strip()}%"))
    dists = q.all()

    results = []
    for d in dists:
        dn = d.district_name
        env = db.query(APDistrictEnvironment).filter_by(district_id=d.district_id).first()
        rs = db.query(APDistrictRemoteSensing).filter_by(district_name=dn).first()
        sm = db.query(APSoilMoistureDistrict).filter(APSoilMoistureDistrict.district.ilike(dn)).first()
        dgw = db.query(APGroundwaterDistrict).filter(APGroundwaterDistrict.district.ilike(dn)).first()
        rain_rows = db.query(APDistrictRainfall30d).filter(APDistrictRainfall30d.district.ilike(dn)).all()
        rain_30 = round(sum(r.rainfall_mm or 0 for r in rain_rows), 1) if rain_rows else None
        rh_avg = round(sum(r.rh_mean_pct for r in rain_rows if r.rh_mean_pct is not None) / max(1, len([r for r in rain_rows if r.rh_mean_pct is not None])), 1) if any(r.rh_mean_pct is not None for r in rain_rows) else None
        tmax_avg = round(sum(r.tmax_c for r in rain_rows if r.tmax_c is not None) / max(1, len([r for r in rain_rows if r.tmax_c is not None])), 1) if any(r.tmax_c is not None for r in rain_rows) else None

        wells = db.query(APCGWBWell.water_level_mbgl).filter(APCGWBWell.district.ilike(dn), APCGWBWell.water_level_mbgl.isnot(None)).all()
        actual_cgwb_avg = round(sum(w[0] for w in wells) / len(wells), 2) if wells else None

        pred_depth = None
        risk_prob = None
        risk_band = "Unavailable"
        if bundle and env and rs and sm and rain_30 is not None and rh_avg is not None and tmax_avg is not None:
            feat_map = {
                "latitude": d.centroid_lat,
                "longitude": d.centroid_lon,
                "slope_mean_deg": env.slope_mean_deg,
                "sand_pct": env.sand_pct,
                "clay_pct": env.clay_pct,
                "soc_g_kg": env.soc_g_kg,
                "ph_h2o": env.ph_h2o,
                "awc_derived": env.awc_derived,
                "cropland_pct": env.cropland_pct,
                "forest_pct": env.forest_pct,
                "soil_nitrogen_g_kg": rs.soil_nitrogen_g_kg,
                "et_actual_mm_yr": rs.et_actual_mm_yr,
                "pet_mm_yr": rs.pet_mm_yr,
                "ndvi_mean": rs.ndvi_mean,
                "rain_30d_mm": rain_30,
                "rh_30d_avg": rh_avg,
                "tmax_30d_avg": tmax_avg,
                "sm_30cm_pct": sm.sm_30cm_pct,
            }
            if all(v is not None for v in feat_map.values()):
                X = np.array([[float(feat_map[c]) for c in bundle["feature_cols"]]])
                pred_depth = round(float(bundle["reg_model"].predict(X)[0]), 2)
                risk_prob = round(float(bundle["clf_model"].predict_proba(X)[0][1]), 3)
                risk_band = "High Risk" if risk_prob >= 0.65 else ("Moderate Watch" if risk_prob >= 0.35 else "Low Risk")

        results.append({
            "district": dn,
            "predicted_cgwb_depth_mbgl": pred_depth,
            "risk_probability_ge8m": risk_prob,
            "risk_band": risk_band,
            "actual_cgwb_avg_mbgl": actual_cgwb_avg,
            "actual_apwrims_mbgl": dgw.current_mbgl if dgw else None,
            "soil_moisture_30cm_pct": sm.sm_30cm_pct if sm else None,
            "rain_30d_mm": rain_30,
            "label": "Model estimate",
        })

    return {
        "model_ready": bundle is not None,
        "district_filter": district or "All Andhra Pradesh",
        "predictions": sorted(results, key=lambda x: (x["risk_probability_ge8m"] or -1), reverse=True),
        "caveat": "Model estimate trained on 593 CGWB Jan 2026 wells + district predictors — verify with field readings.",
    }


def recommend_crops(db: Session, district: str) -> dict:
    dn = district.strip()
    sm = db.query(APSoilMoistureDistrict).filter(APSoilMoistureDistrict.district.ilike(f"%{dn}%")).first()
    rs = db.query(APDistrictRemoteSensing).filter(APDistrictRemoteSensing.district_name.ilike(f"%{dn}%")).first()
    env = db.query(APDistrictEnvironment).filter(APDistrictEnvironment.district_name.ilike(f"%{dn}%")).first()
    gw = db.query(APGroundwaterDistrict).filter(APGroundwaterDistrict.district.ilike(f"%{dn}%")).first()
    irr_rows = db.query(APIrrigationCoverage).filter(APIrrigationCoverage.district.ilike(f"%{dn}%")).all()
    net_irr = next((r for r in irr_rows if "net" in (r.metric_type or "").lower()), irr_rows[0] if irr_rows else None)
    rain_rows = db.query(APDistrictRainfall30d).filter(APDistrictRainfall30d.district.ilike(f"%{dn}%")).all()
    fc = db.query(APWeatherForecast).filter(APWeatherForecast.district.ilike(f"%{dn}%")).all()

    rain_30d = round(sum(r.rainfall_mm or 0 for r in rain_rows), 1) if rain_rows else None
    fc_rain_7d = round(sum(f.precipitation_mm or 0 for f in fc), 1) if fc else 0.0
    sm30 = float(sm.sm_30cm_pct) if (sm and sm.sm_30cm_pct is not None) else None
    et_ratio = round((rs.et_actual_mm_yr / rs.pet_mm_yr), 3) if (rs and rs.et_actual_mm_yr and rs.pet_mm_yr) else None
    ndvi = float(rs.ndvi_mean) if (rs and rs.ndvi_mean is not None) else None
    ph = float(env.ph_h2o) if (env and env.ph_h2o is not None) else None
    sand = float(env.sand_pct) if (env and env.sand_pct is not None) else None
    clay = float(env.clay_pct) if (env and env.clay_pct is not None) else None
    texture = (env.usda_texture_class or "") if env else ""
    gw_depth = float(gw.current_mbgl) if (gw and gw.current_mbgl is not None) else None
    canal_share_pct = (
        round((float(net_irr.canals_lakh_ha or 0) / float(net_irr.total_lakh_ha)) * 100, 1)
        if (net_irr and net_irr.total_lakh_ha and float(net_irr.total_lakh_ha) > 0)
        else None
    )

    # Ideal agronomy profiles per crop (moisture %, clay %, pH, groundwater stress tolerance)
    profiles = {
        "Paddy (Rice)": {"opt_sm": 68.0, "opt_clay": 38.0, "opt_ph": 6.4, "water_idx": 1.00, "et_opt": 0.50},
        "Cotton": {"opt_sm": 48.0, "opt_clay": 42.0, "opt_ph": 7.4, "water_idx": 0.68, "et_opt": 0.36},
        "Chilli": {"opt_sm": 44.0, "opt_clay": 26.0, "opt_ph": 6.6, "water_idx": 0.58, "et_opt": 0.40},
        "Maize": {"opt_sm": 42.0, "opt_clay": 24.0, "opt_ph": 6.5, "water_idx": 0.48, "et_opt": 0.38},
        "Groundnut": {"opt_sm": 32.0, "opt_clay": 18.0, "opt_ph": 6.3, "water_idx": 0.34, "et_opt": 0.28},
        "Red Gram (Tur)": {"opt_sm": 26.0, "opt_clay": 22.0, "opt_ph": 6.8, "water_idx": 0.22, "et_opt": 0.24},
        "Ragi / Millets": {"opt_sm": 22.0, "opt_clay": 20.0, "opt_ph": 6.2, "water_idx": 0.16, "et_opt": 0.22},
        "Black / Green Gram": {"opt_sm": 28.0, "opt_clay": 28.0, "opt_ph": 7.0, "water_idx": 0.18, "et_opt": 0.25},
    }

    ranked = []
    for c in CROP_BENCHMARKS:
        prof = profiles.get(c["crop"], {"opt_sm": 40.0, "opt_clay": 25.0, "opt_ph": 6.7, "water_idx": 0.45, "et_opt": 0.35})
        score = 0.0
        reasons = []

        # 1. Continuous Root-Zone Soil Moisture fit (0–32 pts)
        if sm30 is not None:
            diff_sm = abs(sm30 - prof["opt_sm"])
            pts_sm = max(4.0, 32.0 - diff_sm * 0.58)
            score += pts_sm
            if diff_sm <= 10:
                reasons.append(f"Strong moisture match ({sm30:.1f}% root-zone wetness)")
            elif sm30 < prof["opt_sm"] - 15:
                reasons.append(f"Soil is drier ({sm30:.1f}%) than ideal ({prof['opt_sm']:.0f}%) — needs irrigation")
            elif sm30 > prof["opt_sm"] + 18:
                reasons.append(f"Good moisture buffer ({sm30:.1f}%) — avoid waterlogging")
        else:
            score += 18.0

        # 2. Groundwater depth + canal irrigation support (0–24 pts)
        if gw_depth is not None or canal_share_pct is not None:
            gw_ok = max(0.0, min(1.0, (16.0 - (gw_depth if gw_depth is not None else 7.0)) / 13.0))
            canal_ok = max(0.0, min(1.0, (canal_share_pct or 0.0) / 70.0))
            water_avail = min(1.0, 0.55 * gw_ok + 0.45 * canal_ok + (0.15 if (canal_share_pct or 0) > 40 else 0.0))
            mismatch = abs(water_avail - prof["water_idx"])
            score += max(4.0, 24.0 - mismatch * 24.0)
            if prof["water_idx"] >= 0.7 and (canal_share_pct or 0) >= 35:
                reasons.append(f"Supported by {canal_share_pct:.0f}% canal irrigation coverage")
            elif prof["water_idx"] <= 0.35 and (gw_depth or 0) >= 8.0:
                reasons.append(f"Water-saving choice for deeper groundwater ({gw_depth:.1f} m bgl)")
            elif prof["water_idx"] >= 0.7 and (gw_depth or 0) >= 9.0 and (canal_share_pct or 0) < 20:
                reasons.append(f"High water need risky at {gw_depth:.1f} m groundwater depth")
        else:
            score += 14.0

        # 3. Continuous ET/PET aridity fit (0–16 pts)
        if et_ratio is not None:
            pts_et = max(2.0, 16.0 - abs(et_ratio - prof["et_opt"]) * 42.0)
            score += pts_et
        else:
            score += 9.0

        # 4. Continuous Rainfall (30d + 7d forecast) fit (0–12 pts)
        total_rain = (rain_30d or 0.0) + fc_rain_7d
        rain_idx = min(1.0, total_rain / 80.0)
        pts_rain = max(2.0, 12.0 - abs(rain_idx - prof["water_idx"] * 0.75) * 11.0)
        score += pts_rain

        # 5. Soil pH & Clay/Texture fit (0–10 pts)
        pts_soil = 0.0
        if ph is not None:
            pts_soil += max(0.0, 5.0 - abs(ph - prof["opt_ph"]) * 2.8)
        else:
            pts_soil += 2.5
        if clay is not None:
            pts_soil += max(0.0, 5.0 - abs(clay - prof["opt_clay"]) * 0.16)
        else:
            pts_soil += 2.5
        score += pts_soil
        if texture and any(tok in c["soil"].lower() for tok in texture.lower().split()):
            reasons.append(f"Suits {texture} soil")

        # 6. NDVI vigor factor (0–6 pts)
        if ndvi is not None:
            ndvi_idx = max(0.0, min(1.0, (ndvi - 0.2) / 0.55))
            score += max(1.0, 6.0 - abs(ndvi_idx - prof["water_idx"]) * 5.0)
        else:
            score += 3.5

        avg_modal = db.query(func.avg(APMarketPrice.modal_price)).filter(
            APMarketPrice.commodity.ilike(f"%{c['crop'].split()[0]}%"),
            APMarketPrice.modal_price.isnot(None),
        ).scalar()

        score = round(max(12.0, min(97.0, score)), 1)
        if not reasons:
            reasons.append(f"Balanced fit for {dn}'s {sm30:.0f}% soil moisture" if sm30 is not None else f"Balanced regional fit for {dn}")

        ranked.append({
            **c,
            "suitability_score": score,
            "tier": "Highly Suitable" if score >= 75 else ("Moderately Suitable" if score >= 58 else "Caution / High Water Need"),
            "avg_ap_modal_price_inr_qtl": round(float(avg_modal), 0) if avg_modal else None,
            "reasons": reasons,
        })

    ranked.sort(key=lambda x: x["suitability_score"], reverse=True)
    return {
        "district": dn,
        "inputs": {
            "soil_moisture_30cm_pct": sm30,
            "groundwater_depth_mbgl": gw_depth,
            "canal_irrigation_pct": canal_share_pct,
            "rainfall_30d_mm": rain_30d,
            "et_actual_mm_yr": rs.et_actual_mm_yr if rs else None,
            "pet_mm_yr": rs.pet_mm_yr if rs else None,
            "aridity_et_pet": et_ratio,
            "ndvi_mean": ndvi,
            "soil_ph": ph,
            "soil_texture": texture or None,
            "forecast_rain_7d_mm": fc_rain_7d,
        },
        "recommendations": ranked,
        "label": "Model estimate",
        "disclaimer": "Calculated uniquely per district using real soil moisture, groundwater depth, canal irrigation %, rainfall, pH, soil clay %, and aridity balance. Always confirm with local Soil Health Card before sowing.",
    }


def forecast_water_balance(db: Session, district: str) -> dict:
    dn = district.strip()
    res_rows = db.query(APReservoirSnapshot).filter(APReservoirSnapshot.district.ilike(f"%{dn}%")).all()
    tank = db.query(APMITankDistrict).filter(APMITankDistrict.district.ilike(f"%{dn}%")).first()
    fc = db.query(APWeatherForecast).filter(APWeatherForecast.district.ilike(f"%{dn}%")).order_by(APWeatherForecast.valid_date.asc()).all()
    sm = db.query(APSoilMoistureDistrict).filter(APSoilMoistureDistrict.district.ilike(f"%{dn}%")).first()

    res_cap = round(sum(r.gross_capacity_tmc or 0 for r in res_rows), 2)
    res_cur = round(sum(r.current_storage_tmc or 0 for r in res_rows), 2)
    tank_cap = tank.storage_capacity_tmc if tank else 0.0
    tank_cur = tank.current_storage_tmc if tank else 0.0
    total_cap = round(res_cap + (tank_cap or 0), 2)
    total_cur = round(res_cur + (tank_cur or 0), 2)
    fill_pct = round((total_cur / total_cap) * 100, 1) if total_cap > 0 else None

    fc_rain_7d = round(sum(f.precipitation_mm or 0 for f in fc), 1) if fc else 0.0
    # Transparent scenario depletion rate (conservative non-monsoon 0.35% storage/day unless rain recharge)
    daily_series = []
    cur_pct = fill_pct
    for i in range(1, 31):
        rain_i = fc[i - 1].precipitation_mm if (i <= len(fc) and fc[i - 1].precipitation_mm) else 0.0
        if cur_pct is not None:
            recharge = min(2.0, rain_i * 0.08)
            cur_pct = max(0.0, min(100.0, round(cur_pct - 0.35 + recharge, 2)))
        daily_series.append({"day": i, "projected_fill_pct": cur_pct, "expected_rain_mm": round(rain_i, 1) if i <= len(fc) else None})

    return {
        "district": dn,
        "baseline": {
            "reservoir_storage_tmc": res_cur,
            "reservoir_capacity_tmc": res_cap,
            "mi_tank_storage_tmc": tank_cur,
            "mi_tank_capacity_tmc": tank_cap,
            "combined_fill_pct": fill_pct,
            "forecast_rain_7d_mm": fc_rain_7d,
            "soil_moisture_30cm_pct": sm.sm_30cm_pct if sm else None,
        },
        "projection_30d": daily_series,
        "label": "Model estimate",
        "methodology": "Transparent conservative projection: -0.35%/day dry-season drawdown + Open-Meteo 7-day rain recharge proxy. NOT a calibrated hydrological dam-routing model.",
    }
