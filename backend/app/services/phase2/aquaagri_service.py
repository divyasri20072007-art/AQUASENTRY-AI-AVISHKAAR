"""AquaAgri modular service — real DB queries for Datasets 05, 14, 17, 21, 22, 23, 24, 25, 26, 27."""

from __future__ import annotations

from typing import Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.phase2_entities import (
    APDistrictEnvironment,
    APDistrictRainfall30d,
    APDistrictRemoteSensing,
    APIrrigationCoverage,
    APMarketPrice,
    APRasterLayer,
    APSoilMoistureDistrict,
    APWeatherDailySummary,
    APWeatherForecast,
)

# FAO-56 reference crop benchmarks (explicitly labeled Model estimate)
CROP_BENCHMARKS = [
    {"crop": "Paddy (Rice)", "season": "Kharif", "water_req_mm": 1200, "duration_days": 125, "drought_tolerance": "Low", "soil": "Clay / Clay Loam"},
    {"crop": "Cotton", "season": "Kharif", "water_req_mm": 750, "duration_days": 165, "drought_tolerance": "Moderate", "soil": "Clay Loam / Black"},
    {"crop": "Chilli", "season": "Kharif / Rabi", "water_req_mm": 650, "duration_days": 150, "drought_tolerance": "Low–Moderate", "soil": "Sandy / Clay Loam"},
    {"crop": "Maize", "season": "Kharif / Rabi", "water_req_mm": 550, "duration_days": 100, "drought_tolerance": "Moderate", "soil": "Loam"},
    {"crop": "Groundnut", "season": "Kharif / Rabi", "water_req_mm": 500, "duration_days": 105, "drought_tolerance": "Moderate–High", "soil": "Sandy Loam"},
    {"crop": "Red Gram (Tur)", "season": "Kharif", "water_req_mm": 400, "duration_days": 150, "drought_tolerance": "High", "soil": "Sandy / Red Loam"},
    {"crop": "Ragi / Millets", "season": "Kharif", "water_req_mm": 350, "duration_days": 95, "drought_tolerance": "Very High", "soil": "Red / Loam"},
    {"crop": "Black / Green Gram", "season": "Rabi", "water_req_mm": 300, "duration_days": 70, "drought_tolerance": "High", "soil": "Residual Moisture Loam"},
]


def get_aquaagri_overview(db: Session, district: Optional[str] = None, commodity: Optional[str] = None) -> dict:
    sm_q = db.query(APSoilMoistureDistrict)
    env_q = db.query(APDistrictEnvironment)
    irr_q = db.query(APIrrigationCoverage)
    mkt_q = db.query(APMarketPrice)
    temp_q = db.query(APWeatherDailySummary).filter_by(dataset_id="24")
    rh_q = db.query(APWeatherDailySummary).filter_by(dataset_id="25")
    fc_q = db.query(APWeatherForecast)

    if district and district.strip():
        like = f"%{district.strip()}%"
        sm_q = sm_q.filter(APSoilMoistureDistrict.district.ilike(like))
        env_q = env_q.filter(APDistrictEnvironment.district_name.ilike(like))
        irr_q = irr_q.filter(APIrrigationCoverage.district.ilike(like))
        mkt_q = mkt_q.filter(APMarketPrice.district.ilike(like))
        temp_q = temp_q.filter(APWeatherDailySummary.district.ilike(like))
        rh_q = rh_q.filter(APWeatherDailySummary.district.ilike(like))
        fc_q = fc_q.filter(APWeatherForecast.district.ilike(like))

    if commodity and commodity.strip():
        mkt_q = mkt_q.filter(APMarketPrice.commodity.ilike(f"%{commodity.strip()}%"))

    sm_rows = sm_q.order_by(APSoilMoistureDistrict.district.asc()).all()
    env_rows = env_q.order_by(APDistrictEnvironment.district_name.asc()).all()
    irr_rows = irr_q.order_by(APIrrigationCoverage.district.asc(), APIrrigationCoverage.metric_type.asc()).all()
    mkt_rows = mkt_q.order_by(APMarketPrice.arrival_date.desc().nullslast()).limit(60).all()
    temp_rows = temp_q.order_by(APWeatherDailySummary.obs_date.desc()).limit(30).all()
    rh_rows = rh_q.order_by(APWeatherDailySummary.obs_date.desc()).limit(30).all()
    fc_rows = fc_q.order_by(APWeatherForecast.valid_date.asc()).limit(28).all()
    et_rasters = db.query(APRasterLayer).filter_by(dataset_id="23").count()
    ndvi_rasters = db.query(APRasterLayer).filter_by(dataset_id="27").count()

    rs_q = db.query(APDistrictRemoteSensing)
    rain_q = db.query(APDistrictRainfall30d)
    if district and district.strip():
        like = f"%{district.strip()}%"
        rs_q = rs_q.filter(APDistrictRemoteSensing.district_name.ilike(like))
        rain_q = rain_q.filter(APDistrictRainfall30d.district.ilike(like))
    rs_rows = rs_q.all()
    rain_vals = [r.rainfall_mm for r in rain_q.all() if r.rainfall_mm is not None]
    avg_n = round(sum(r.soil_nitrogen_g_kg for r in rs_rows if r.soil_nitrogen_g_kg is not None) / len([r for r in rs_rows if r.soil_nitrogen_g_kg is not None]), 2) if any(r.soil_nitrogen_g_kg is not None for r in rs_rows) else None
    avg_et = round(sum(r.et_actual_mm_yr for r in rs_rows if r.et_actual_mm_yr is not None) / len([r for r in rs_rows if r.et_actual_mm_yr is not None]), 1) if any(r.et_actual_mm_yr is not None for r in rs_rows) else None
    avg_pet = round(sum(r.pet_mm_yr for r in rs_rows if r.pet_mm_yr is not None) / len([r for r in rs_rows if r.pet_mm_yr is not None]), 1) if any(r.pet_mm_yr is not None for r in rs_rows) else None
    avg_ndvi = round(sum(r.ndvi_mean for r in rs_rows if r.ndvi_mean is not None) / len([r for r in rs_rows if r.ndvi_mean is not None]), 3) if any(r.ndvi_mean is not None for r in rs_rows) else None
    # Note: divide sum by distinct districts if unfiltered
    rain_30d_dist_avg = round(sum(rain_vals) / max(1, len({r.district for r in rain_q.all()})), 1) if rain_vals else None

    # Evidence-based moisture + soil recommendation (documented assumptions!)
    avg_sm_30 = round(sum(r.sm_30cm_pct for r in sm_rows if r.sm_30cm_pct is not None) / len([r for r in sm_rows if r.sm_30cm_pct is not None]), 1) if any(r.sm_30cm_pct is not None for r in sm_rows) else None
    recommended = []
    if avg_sm_30 is not None:
        if avg_sm_30 < 35:
            recommended = [c for c in CROP_BENCHMARKS if c["water_req_mm"] <= 500]
            rec_note = f"Root-zone moisture (30 cm) averages {avg_sm_30}% — favoring drought-tolerant crops (≤500 mm) and drip/mulching."
        elif avg_sm_30 < 60:
            recommended = [c for c in CROP_BENCHMARKS if c["water_req_mm"] <= 750]
            rec_note = f"Root-zone moisture (30 cm) averages {avg_sm_30}% — moderate water crops (≤750 mm) suitable; supplement with scheduled irrigation."
        else:
            recommended = CROP_BENCHMARKS
            rec_note = f"Root-zone moisture (30 cm) averages {avg_sm_30}% — adequate moisture for standard seasonal crops; monitor forecast before paddy."
    else:
        recommended = CROP_BENCHMARKS
        rec_note = "District soil moisture unavailable for current filter — showing general FAO-56 reference crops (Model estimate)."

    commodities = [
        r[0]
        for r in db.query(APMarketPrice.commodity)
        .group_by(APMarketPrice.commodity)
        .order_by(func.count(APMarketPrice.id).desc())
        .limit(40)
        .all()
    ]

    return {
        "district_filter": district or "All Andhra Pradesh",
        "kpis": {
            "soil_moisture_30cm_avg_pct": avg_sm_30,
            "market_price_records_total": db.query(func.count(APMarketPrice.id)).scalar() or 0,
            "irrigation_coverage_rows": len(irr_rows),
            "temp_obs_count": temp_q.count(),
            "rh_obs_count": rh_q.count(),
            "et_geotiff_tiles": et_rasters,
            "ndvi_geotiff_tiles": ndvi_rasters,
            "soil_nitrogen_g_kg": avg_n,
            "et_actual_mm_yr": avg_et,
            "pet_mm_yr": avg_pet,
            "ndvi_mean": avg_ndvi,
            "rainfall_30d_mm": rain_30d_dist_avg,
            "soil_npk_caveat": "SoilGrids provides N, pH, SOC, sand/silt/clay, BD & AWC. EC, P & K are genuinely Unavailable — use Soil Health Card lab tests.",
        },
        "remote_sensing": [
            {
                "district": r.district_name,
                "soil_nitrogen_g_kg": r.soil_nitrogen_g_kg,
                "et_actual_mm_yr": r.et_actual_mm_yr,
                "pet_mm_yr": r.pet_mm_yr,
                "ndvi_mean": r.ndvi_mean,
                "et_period": r.et_period,
                "ndvi_period": r.ndvi_period,
            }
            for r in rs_rows
        ],
        "recommendation_note": rec_note,
        "recommended_crops": recommended,
        "all_crops": CROP_BENCHMARKS,
        "top_commodities": commodities,
        "soil_moisture": [
            {
                "district": s.district,
                "sm_5cm_pct": s.sm_5cm_pct,
                "sm_30cm_pct": s.sm_30cm_pct,
                "sm_100cm_pct": s.sm_100cm_pct,
                "sm_150cm_pct": s.sm_150cm_pct,
                "snapshot": s.snapshot_label,
            }
            for s in sm_rows
        ],
        "soil_and_lulc": [
            {
                "district": e.district_name,
                "usda_texture_class": e.usda_texture_class,
                "ph_h2o": e.ph_h2o,
                "soc_g_kg": e.soc_g_kg,
                "awc_derived": e.awc_derived,
                "lulc_year": e.lulc_year,
                "cropland_pct": e.cropland_pct,
                "forest_pct": e.forest_pct,
                "water_pct": e.water_pct,
                "builtup_pct": e.builtup_pct,
            }
            for e in env_rows
        ],
        "irrigation_coverage": [
            {
                "district": ir.district,
                "agri_year": ir.agri_year,
                "metric_type": ir.metric_type,
                "canals_lakh_ha": ir.canals_lakh_ha,
                "tanks_lakh_ha": ir.tanks_lakh_ha,
                "wells_lakh_ha": ir.wells_lakh_ha,
                "others_lakh_ha": ir.others_lakh_ha,
                "total_lakh_ha": ir.total_lakh_ha,
                "unit": ir.unit,
            }
            for ir in irr_rows
        ],
        "market_prices": [
            {
                "district": m.district,
                "market": m.market,
                "commodity": m.commodity,
                "variety": m.variety,
                "arrival_date": m.arrival_date.isoformat() if m.arrival_date else None,
                "min_price": m.min_price,
                "max_price": m.max_price,
                "modal_price": m.modal_price,
                "unit": m.unit,
            }
            for m in mkt_rows
        ],
        "temperature_obs": [
            {
                "district": t.district,
                "station": t.station_name,
                "date": t.obs_date.isoformat(),
                "tmax_c": t.tmax_c,
                "tmin_c": t.tmin_c,
                "tmean_c": t.tmean_c,
            }
            for t in temp_rows
        ],
        "humidity_obs": [
            {
                "district": h.district,
                "station": h.station_name,
                "date": h.obs_date.isoformat(),
                "rh_morning_pct": h.rh_morning_pct,
                "rh_evening_pct": h.rh_evening_pct,
            }
            for h in rh_rows
        ],
        "forecasts": [
            {
                "district": f.district,
                "valid_date": f.valid_date.isoformat(),
                "tmax_c": f.tmax_c,
                "tmin_c": f.tmin_c,
                "precipitation_mm": f.precipitation_mm,
                "rain_prob_pct": f.rain_prob_pct,
            }
            for f in fc_rows
        ],
    }
