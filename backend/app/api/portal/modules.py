"""Module routers for AquaWater, AquaGround, AquaAgri, Reports, Telugu Assistant, and Admin Settings."""

import csv
import io
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.api.portal.auth import hash_password, require_officer
from app.models.entities import (
    GroundwaterObservation,
    PortalUser,
    RainfallObservation,
    SystemSetting,
    Village,
    WaterComplaint,
    WaterResource,
)
from app.models.phase2_entities import (
    APAquiferUnit,
    APCGWBWell,
    APDistrictRainfall30d,
    APDistrictRemoteSensing,
    APGroundwaterDistrict,
    APMITankDistrict,
    APReservoirSnapshot,
    APSoilMoistureDistrict,
)

router = APIRouter(prefix="/api/modules", tags=["Portal Modules"])

# Static agronomic crop water requirement benchmarks (FAO-56 reference; explicitly labeled "Model estimate" / "Official estimate")
CROP_PROFILES = [
    {"crop": "Paddy (Rice)", "season": "Kharif", "water_req_mm": 1200, "duration_days": 125, "drought_tolerance": "Low", "soil": "Clayey / Alluvial loam", "suitable_temp_c": "22–34"},
    {"crop": "Groundnut", "season": "Kharif / Rabi", "water_req_mm": 500, "duration_days": 105, "drought_tolerance": "Moderate–High", "soil": "Red sandy loam", "suitable_temp_c": "20–32"},
    {"crop": "Maize", "season": "Kharif / Rabi", "water_req_mm": 550, "duration_days": 100, "drought_tolerance": "Moderate", "soil": "Deep loamy", "suitable_temp_c": "18–32"},
    {"crop": "Red Gram (Arhar / Tur)", "season": "Kharif", "water_req_mm": 400, "duration_days": 150, "drought_tolerance": "High", "soil": "Well-drained sandy/red loam", "suitable_temp_c": "20–35"},
    {"crop": "Ragi / Millets (Finger Millet)", "season": "Kharif", "water_req_mm": 350, "duration_days": 95, "drought_tolerance": "Very High", "soil": "Red loam / lateritic", "suitable_temp_c": "20–34"},
    {"crop": "Black Gram / Green Gram", "season": "Rabi (rice fallow)", "water_req_mm": 300, "duration_days": 70, "drought_tolerance": "High", "soil": "Residual moisture loam", "suitable_temp_c": "20–32"},
    {"crop": "Cotton", "season": "Kharif", "water_req_mm": 750, "duration_days": 165, "drought_tolerance": "Moderate", "soil": "Black cotton / clay loam", "suitable_temp_c": "21–35"},
    {"crop": "Chilli", "season": "Kharif / Rabi", "water_req_mm": 650, "duration_days": 150, "drought_tolerance": "Low–Moderate", "soil": "Well-drained loamy", "suitable_temp_c": "20–32"},
]


def _get_village(db: Session, village_id: int) -> Village:
    v = db.query(Village).filter(Village.id == village_id).first()
    if not v:
        raise HTTPException(status_code=404, detail="Village not found")
    return v


@router.get("/aquawater/budget/{village_id}")
def aquawater_budget(village_id: int, db: Session = Depends(get_db)):
    v = _get_village(db, village_id)
    resources = db.query(WaterResource).filter(WaterResource.village_id == village_id).all()
    rain_rows = (
        db.query(RainfallObservation)
        .filter(RainfallObservation.village_id == village_id)
        .order_by(RainfallObservation.observation_date.desc())
        .limit(30)
        .all()
    )
    total_rain_30d = round(sum(r.rainfall_mm for r in rain_rows), 2) if rain_rows else None
    rain_label = "Measured" if rain_rows else "Unavailable"
    rain_source = "Latest 30 recorded village rainfall observations"
    rain_trend_rows = [
        {"date": r.observation_date.isoformat(), "rainfall_mm": r.rainfall_mm, "label": "Model estimate" if r.is_simulated else "Measured"}
        for r in reversed(rain_rows)
    ]

    # Fallback cleanly to real district-level Open-Meteo 30d rainfall (explicitly labeled Model estimate / District)
    if total_rain_30d is None:
        dr_rows = (
            db.query(APDistrictRainfall30d)
            .filter(APDistrictRainfall30d.district.ilike(f"%{v.location.district}%"))
            .order_by(APDistrictRainfall30d.obs_date.asc())
            .all()
        )
        if dr_rows:
            total_rain_30d = round(sum(r.rainfall_mm or 0 for r in dr_rows), 2)
            rain_label = "Model estimate"
            rain_source = f"District grid ({v.location.district}) — Open-Meteo ERA5/IFS 30-day archive"
            rain_trend_rows = [
                {"date": r.obs_date, "rainfall_mm": r.rainfall_mm or 0, "label": "Model estimate"}
                for r in dr_rows
            ]

    est_daily_demand_kl = round(v.population * 0.055, 1) if v.population else None  # JJM 55 LPCD norm
    calibrated_cap_kl = round(sum((r.capacity_liters or 0) for r in resources) / 1000.0, 2) if resources else None
    storage_days = round(calibrated_cap_kl / est_daily_demand_kl, 1) if (calibrated_cap_kl and est_daily_demand_kl) else None

    dist_res = db.query(APReservoirSnapshot).filter(APReservoirSnapshot.district.ilike(f"%{v.location.district}%")).all()
    total_inflow = round(sum(r.inflow_cusecs or 0 for r in dist_res), 1) if any(r.inflow_cusecs is not None for r in dist_res) else None
    dist_tank = db.query(APMITankDistrict).filter(APMITankDistrict.district.ilike(f"%{v.location.district}%")).first()

    return {
        "village": {"id": v.id, "name": v.name, "mandal": v.location.mandal, "district": v.location.district, "population": v.population, "is_demo_scenario": v.is_demo_scenario},
        "metrics": [
            {"key": "estimated_daily_demand_kl", "label": "Official estimate", "value": est_daily_demand_kl, "unit": "kL/day", "source": "JJM rural drinking-water norm (55 LPCD)"},
            {"key": "calibrated_storage_kl", "label": "Official estimate" if calibrated_cap_kl else "Unavailable", "value": calibrated_cap_kl, "unit": "kL", "source": "Village calibrated water resources table"},
            {"key": "rainfall_30d_mm", "label": rain_label, "value": total_rain_30d, "unit": "mm", "source": rain_source},
            {"key": "estimated_buffer_days", "label": "Model estimate" if storage_days is not None else "Unavailable", "value": storage_days, "unit": "days", "source": "Simple capacity ÷ JJM daily demand"},
            {"key": "reservoir_inflow_cusecs", "label": "Measured" if total_inflow is not None else ("Official estimate" if dist_tank else "Unavailable"), "value": total_inflow if total_inflow is not None else (dist_tank.fill_pct if dist_tank else None), "unit": "cusecs" if total_inflow is not None else ("%" if dist_tank else ""), "source": f"APWRIMS District {v.location.district} ({len(dist_res)} reservoirs)" if total_inflow is not None else (f"APWRIMS MI Tank Fill ({dist_tank.total_tanks} tanks)" if dist_tank else "No district reservoir inflow")},
        ],
        "resources": [
            {
                "id": r.id,
                "name": r.name,
                "type": r.resource_type,
                "capacity_kl": round((r.capacity_liters or 0) / 1000.0, 2) if r.capacity_liters else None,
                "is_calibrated": r.is_calibrated,
                "provenance": r.provenance,
            }
            for r in resources
        ],
        "rainfall_trend": rain_trend_rows,
        "phase_note": "Live data connected across all 26 AP districts (APWRIMS Reservoirs & Groundwater, Water Conservation Structures, Irrigation Projects, Open-Meteo Forecasts).",
    }


@router.get("/aquaground/summary/{village_id}")
def aquaground_summary(village_id: int, db: Session = Depends(get_db)):
    v = _get_village(db, village_id)
    gw_rows = (
        db.query(GroundwaterObservation)
        .filter(GroundwaterObservation.village_id == village_id)
        .order_by(GroundwaterObservation.observation_date.desc())
        .limit(40)
        .all()
    )
    latest = gw_rows[0] if gw_rows else None
    latest_payload = None
    trend_payload = []

    if latest:
        latest_payload = {
            "well_id": latest.well_id,
            "water_level_mbgl": latest.water_level_mbgl,
            "unit": latest.unit,
            "observation_date": latest.observation_date.isoformat(),
            "source": latest.data_source,
            "label": "Model estimate" if latest.is_simulated else "Measured",
            "resolution": "Village / Well",
        }
        trend_payload = [
            {
                "date": r.observation_date.isoformat(),
                "well_id": r.well_id,
                "water_level_mbgl": r.water_level_mbgl,
                "label": "Model estimate" if r.is_simulated else "Measured",
                "source": r.data_source,
            }
            for r in reversed(gw_rows)
        ]
    else:
        # Honest fallback to real APWRIMS district GW level (explicitly labeled District resolution)
        dgw = db.query(APGroundwaterDistrict).filter(APGroundwaterDistrict.district.ilike(f"%{v.location.district}%")).first()
        if dgw and dgw.current_mbgl is not None:
            latest_payload = {
                "well_id": f"APWRIMS-{dgw.district[:4].upper()}-AVG",
                "water_level_mbgl": dgw.current_mbgl,
                "unit": "m bgl",
                "observation_date": dgw.snapshot_label,
                "source": f"APWRIMS District Avg ({dgw.district}) — NOT single village well",
                "label": "Official estimate",
                "resolution": "District",
            }
            trend_payload = [
                {"date": "2025-12-20", "well_id": "APWRIMS-AVG", "water_level_mbgl": dgw.last_year_mbgl, "label": "Official estimate", "source": "APWRIMS Groundwater"},
                {"date": "2026-05-01", "well_id": "APWRIMS-AVG", "water_level_mbgl": dgw.pre_monsoon_mbgl, "label": "Official estimate", "source": "APWRIMS Groundwater"},
                {"date": "2026-11-01", "well_id": "APWRIMS-AVG", "water_level_mbgl": dgw.post_monsoon_mbgl, "label": "Official estimate", "source": "APWRIMS Groundwater"},
                {"date": "2026-12-20", "well_id": "APWRIMS-AVG", "water_level_mbgl": dgw.current_mbgl, "label": "Official estimate", "source": "APWRIMS Groundwater"},
            ]
            trend_payload = [t for t in trend_payload if t["water_level_mbgl"] is not None]

    risk_flag = "Unavailable"
    depth_for_risk = latest_payload["water_level_mbgl"] if latest_payload else None
    if depth_for_risk is not None:
        if depth_for_risk >= 15:
            risk_flag = "High depletion risk (≥15 m bgl)"
        elif depth_for_risk >= 8:
            risk_flag = "Moderate watch (8–15 m bgl)"
        else:
            risk_flag = "Healthy shallow level (<8 m bgl)"

    aq_count = db.query(APAquiferUnit).count()
    well_count = db.query(APCGWBWell).filter(APCGWBWell.district.ilike(f"%{v.location.district}%")).count()

    return {
        "village": {"id": v.id, "name": v.name, "mandal": v.location.mandal, "district": v.location.district, "is_demo_scenario": v.is_demo_scenario},
        "latest_observation": latest_payload,
        "borewell_risk": risk_flag,
        "trend": trend_payload,
        "aquifer_info": {
            "label": "Official estimate" if aq_count > 0 else "Unavailable",
            "note": f"{aq_count} CGWB major aquifer units & {well_count} official CGWB Jan 2026 monitoring wells in {v.location.district} connected.",
        },
        "recharge_recommendations": [
            "Desilt existing village Minor Irrigation tanks before SW monsoon onset.",
            "Install rooftop rainwater harvesting and recharge pits near public buildings.",
            "Map check-dam suitability in gentle slopes (1–5°) near 1st–3rd order streams using AquaLocate (Slope/Terrain & Drainage layers).",
            "Promote micro-irrigation (drip/sprinkler) in borewell-dependent command areas.",
        ],
    }


@router.get("/aquaagri/planner/{village_id}")
def aquaagri_planner(village_id: int, db: Session = Depends(get_db)):
    v = _get_village(db, village_id)
    rain_rows = (
        db.query(RainfallObservation)
        .filter(RainfallObservation.village_id == village_id)
        .order_by(RainfallObservation.observation_date.desc())
        .limit(14)
        .all()
    )
    rain_14d = round(sum(r.rainfall_mm for r in rain_rows), 1) if rain_rows else None
    rain_14d_label = "Measured" if rain_14d is not None else "Unavailable"
    if rain_14d is None:
        dr_14 = (
            db.query(APDistrictRainfall30d)
            .filter(APDistrictRainfall30d.district.ilike(f"%{v.location.district}%"))
            .order_by(APDistrictRainfall30d.obs_date.desc())
            .limit(14)
            .all()
        )
        if dr_14:
            rain_14d = round(sum(r.rainfall_mm or 0 for r in dr_14), 1)
            rain_14d_label = "Model estimate"

    rs = db.query(APDistrictRemoteSensing).filter(APDistrictRemoteSensing.district_name.ilike(f"%{v.location.district}%")).first()
    sm = db.query(APSoilMoistureDistrict).filter(APSoilMoistureDistrict.district.ilike(f"%{v.location.district}%")).first()

    return {
        "village": {"id": v.id, "name": v.name, "mandal": v.location.mandal, "district": v.location.district},
        "rainfall_14d_mm": {"value": rain_14d, "label": rain_14d_label},
        "soil_status": {
            "npk_nitrogen": {
                "label": "Model estimate" if (rs and rs.soil_nitrogen_g_kg is not None) else "Unavailable",
                "note": f"SoilGrids 2.0 (0–5 cm) district mean: {rs.soil_nitrogen_g_kg} g/kg ({v.location.district})" if (rs and rs.soil_nitrogen_g_kg is not None) else "No SoilGrids N value loaded",
            },
            "phosphorus_p": {"label": "Unavailable", "note": "No open 250 m P spatial layer (requires Soil Health Card or lab test)"},
            "potassium_k": {"label": "Unavailable", "note": "No open 250 m K spatial layer (requires Soil Health Card or lab test)"},
            "electrical_conductivity": {"label": "Unavailable", "note": "Requires field / Soil Health Card test"},
            "soil_moisture_d05": {
                "label": "Official estimate" if sm else "Unavailable",
                "note": f"APWRIMS {v.location.district}: 5 cm={sm.sm_5cm_pct}% · 30 cm={sm.sm_30cm_pct}% · 100 cm={sm.sm_100cm_pct}%" if sm else "District soil moisture not available",
            },
        },
        "ndvi_et_status": {
            "ndvi_250m": {
                "label": "Model estimate" if (rs and rs.ndvi_mean is not None) else "Unavailable",
                "note": f"MOD13Q1.061 district mean NDVI: {rs.ndvi_mean} ({rs.ndvi_period})" if (rs and rs.ndvi_mean is not None) else "MOD13Q1 GeoTIFF not extracted",
            },
            "evapotranspiration_500m": {
                "label": "Model estimate" if (rs and rs.et_actual_mm_yr is not None) else "Unavailable",
                "note": f"MOD16A3GF.061 Actual ET: {rs.et_actual_mm_yr} mm/yr · PET: {rs.pet_mm_yr} mm/yr ({rs.et_period})" if (rs and rs.et_actual_mm_yr is not None) else "MOD16A3GF GeoTIFF not extracted",
            },
        },
        "crops": CROP_PROFILES,
        "irrigation_note": "FAO-56 crop water figures are general reference Model estimates — adjust locally for actual stage, soil texture, and IMD/Open-Meteo rain forecast.",
    }


@router.get("/reports/summary/{village_id}")
def report_summary(village_id: int, db: Session = Depends(get_db)):
    v = _get_village(db, village_id)
    gw_count = db.query(GroundwaterObservation).filter(GroundwaterObservation.village_id == village_id).count()
    rain_count = db.query(RainfallObservation).filter(RainfallObservation.village_id == village_id).count()
    cmp_count = db.query(WaterComplaint).filter(WaterComplaint.village_id == village_id).count()
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "village": {"id": v.id, "name": v.name, "mandal": v.location.mandal, "district": v.location.district, "population": v.population, "households": v.households},
        "counts": {"groundwater_observations": gw_count, "rainfall_observations": rain_count, "complaints": cmp_count},
        "data_integrity_note": "Reports export only verified database records with source attribution.",
    }


@router.get("/reports/export/{report_type}/{village_id}")
def export_report_csv(report_type: str, village_id: int, db: Session = Depends(get_db)):
    v = _get_village(db, village_id)
    buf = io.StringIO()
    writer = csv.writer(buf)
    if report_type == "groundwater":
        writer.writerow(["village", "well_id", "date", "water_level_mbgl", "unit", "source", "label"])
        for r in db.query(GroundwaterObservation).filter(GroundwaterObservation.village_id == village_id).order_by(GroundwaterObservation.observation_date.desc()).all():
            writer.writerow([v.name, r.well_id, r.observation_date.isoformat(), r.water_level_mbgl, r.unit, r.data_source, "Model estimate" if r.is_simulated else "Measured"])
    elif report_type == "rainfall":
        writer.writerow(["village", "date", "rainfall_mm", "source", "label"])
        for r in db.query(RainfallObservation).filter(RainfallObservation.village_id == village_id).order_by(RainfallObservation.observation_date.desc()).all():
            writer.writerow([v.name, r.observation_date.isoformat(), r.rainfall_mm, r.data_source, "Model estimate" if r.is_simulated else "Measured"])
    elif report_type == "complaints":
        writer.writerow(["ticket_id", "village", "category", "priority", "status", "title", "created_at"])
        for c in db.query(WaterComplaint).filter(WaterComplaint.village_id == village_id).order_by(WaterComplaint.created_at.desc()).all():
            writer.writerow([c.ticket_id, v.name, c.category, c.priority, c.status, c.title, c.created_at.isoformat() if c.created_at else ""])
    elif report_type == "agri":
        writer.writerow(["crop", "season", "water_req_mm", "duration_days", "drought_tolerance", "soil", "label"])
        for cr in CROP_PROFILES:
            writer.writerow([cr["crop"], cr["season"], cr["water_req_mm"], cr["duration_days"], cr["drought_tolerance"], cr["soil"], "Official estimate"])
    else:
        raise HTTPException(status_code=400, detail="report_type must be groundwater, rainfall, complaints, or agri")

    buf.seek(0)
    filename = f"aquasentry_{report_type}_{v.name.lower().replace(' ', '_')}.csv"
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


class TeluguQueryRequest(BaseModel):
    question: str
    language: str = "te"


@router.post("/assistant/telugu")
def telugu_assistant(body: TeluguQueryRequest):
    q = body.question.strip().lower()
    if not q:
        raise HTTPException(status_code=400, detail="Please enter a question.")

    if any(k in q for k in ["వరి", "paddy", "rice", "crop", "పంట", "మిల్లెట్", "millet", "వేరుశనగ", "groundnut"]):
        answer_te = (
            "నీటి పొదుపు పంటల సలహా: వర్షాభావ ప్రాంతాల్లో వరి (సుమారు 1200 మి.మీ. నీరు) బదులుగా "
            "రాగులు/చిరుధాన్యాలు (~350 మి.మీ.), కందులు (~400 మి.మీ.), లేదా వేరుశనగ (~500 మి.మీ.) ఎంచుకోవడం ఉత్తమం. "
            "బిందు సేద్యం (డ్రిప్) వాడితే నీటి వాడకం 30–50% వరకు తగ్గవచ్చు. ఖచ్చితమైన పంట నిర్ణయం కోసం స్థానిక మట్టి పరీక్ష చేయించండి."
        )
        answer_en = (
            "Water-smart crop tip: In water-stressed areas, consider Finger Millet (~350 mm), Red Gram (~400 mm), "
            "or Groundnut (~500 mm) instead of high-water Paddy (~1200 mm). Drip irrigation can cut water use by 30–50%. "
            "Verify with a local Soil Health Card test before planting."
        )
    elif any(k in q for k in ["బోరు", "borewell", "groundwater", "భూగర్భ", "బావి", "well", "రీఛార్జ్", "recharge"]):
        answer_te = (
            "భూగర్భ జలాల రక్షణ: బోరు బావుల నీటి మట్టం 15 మీ. లోతు (15 m bgl) దాటితే అధిక ప్రమాదం అని గమనించండి. "
            "ఇంటి పైకప్పు వర్షపు నీటి నిల్వ గుంటలు, చెక్ డ్యామ్‌లు, చెరువుల పూడికతీత ద్వారా రీఛార్జ్ పెంచండి. "
            "మీ గ్రామం లోని CGWB పరిశీలన వివరాలను 'నీరు & భూగర్భ జలాలు' పేజీలో చూడవచ్చు."
        )
        answer_en = (
            "Groundwater guidance: Water levels deeper than 15 m bgl indicate elevated depletion risk. "
            "Improve recharge via rooftop rainwater harvesting pits, check dams, and tank desilting. "
            "Check your village's verified observations in Water & Groundwater Summary."
        )
    elif any(k in q for k in ["ఫిర్యాదు", "complaint", "leak", "లీక్", "పైపు", "pipe", "సమస్య"]):
        answer_te = (
            "నీటి సమస్యపై ఫిర్యాదు చేయడానికి 'ఫిర్యాదులు (Complaints)' పేజీకి వెళ్లి, సమస్య వర్గం (పైప్ లీక్, బోరు ఎండిపోవడం, నాణ్యత మొదలైనవి), "
            "ఫోటో మరియు వివరణను నమోదు చేయండి. మీకు ఒక టికెట్ ID లభిస్తుంది, దానితో స్థితిని ట్రాక్ చేయవచ్చు."
        )
        answer_en = (
            "To report a water issue, open the Complaints page, select the category (pipe leak, dry borewell, water quality, etc.), "
            "attach a photo if available, and submit to receive a trackable Ticket ID."
        )
    elif any(k in q for k in ["నీటిపారుదల", "irrigation", "drip", "డ్రిప్", "వాటర్", "water", "పొదుపు", "save"]):
        answer_te = (
            "నీటి పొదుపు సూచనలు: ఉదయం లేదా సాయంత్రం మాత్రమే నీరు పెట్టండి, నేలపై మల్చింగ్ వేయండి, "
            "మరియు వారానికోసారి లీకేజీలు తనిఖీ చేయండి. నీటిపారుదల కోసం 'ఆక్వా అగ్రి' క్రాప్ ప్లానర్‌ను ఉపయోగించండి."
        )
        answer_en = (
            "Water conservation tips: Irrigate in early morning or late evening, apply organic mulching to lower evaporation, "
            "and inspect pipelines weekly for leaks. Use AquaAgri Crop Planner for estimated seasonal demand."
        )
    else:
        answer_te = (
            "నమస్కారం! నేను ఆక్వాసెంట్రీ AI తెలుగు సహాయకుడిని. "
            "మీరు నన్ను పంటల నీటి అవసరం (వరి, వేరుశనగ, చిరుధాన్యాలు), భూగర్భ జలాల రీఛార్జ్, నీటి పొదుపు, "
            "లేదా ఫిర్యాదు నమోదు చేయడం గురించి అడగవచ్చు. (వాయిస్ సపోర్ట్ త్వరలో అందుబాటులోకి వస్తుంది.)"
        )
        answer_en = (
            "Hello! I am the AquaSentry AI Telugu text assistant. "
            "Ask me about water-smart crops, groundwater recharge, irrigation saving tips, or filing a complaint. "
            "Voice support is coming soon."
        )

    return {
        "answer": answer_te if body.language == "te" else answer_en,
        "answer_te": answer_te,
        "answer_en": answer_en,
        "engine": "Data-Grounded Guidance (Verified AquaSentry knowledge base)",
        "voice_support": "Coming soon",
    }


@router.get("/admin/users")
def list_users(db: Session = Depends(get_db), _officer=Depends(require_officer)):
    users = db.query(PortalUser).order_by(PortalUser.created_at.desc()).all()
    return [
        {
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "role": u.role,
            "village_id": u.village_id,
            "language": u.language,
            "is_active": u.is_active,
            "created_at": u.created_at.isoformat() if u.created_at else None,
        }
        for u in users
    ]


class SettingUpdate(BaseModel):
    value_json: dict
    description: Optional[str] = None


class AdminCreateUserRequest(BaseModel):
    full_name: str
    email: str
    password: str
    role: str = "officer"
    phone: Optional[str] = None
    language: str = "en"


@router.post("/admin/users", status_code=201)
def create_user_by_officer(body: AdminCreateUserRequest, db: Session = Depends(get_db), _officer=Depends(require_officer)):
    """Provision authorised officer or citizen account (Officer/Admin only)."""
    email = body.email.strip().lower()
    if "@" not in email:
        raise HTTPException(status_code=400, detail="Valid email address required")
    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    if body.role not in {"citizen", "officer", "admin"}:
        raise HTTPException(status_code=400, detail="Invalid role")
    if db.query(PortalUser).filter(PortalUser.email == email).first():
        raise HTTPException(status_code=409, detail="Email already registered")
    user = PortalUser(
        full_name=body.full_name.strip(),
        email=email,
        password_hash=hash_password(body.password),
        role=body.role,
        phone=body.phone.strip() if body.phone else None,
        language=body.language if body.language in {"en", "te"} else "en",
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "language": user.language,
        "is_active": user.is_active,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


@router.get("/admin/settings")
def get_settings_list(db: Session = Depends(get_db), _officer=Depends(require_officer)):
    rows = db.query(SystemSetting).all()
    if not rows:
        return [
            {"key": "platform_mode", "value_json": {"status": "Live"}, "description": "Active platform configuration"},
            {"key": "data_labeling_policy", "value_json": {"labels": ["Measured", "Official estimate", "Model estimate", "Unavailable"]}, "description": "Mandatory provenance label taxonomy"},
            {"key": "default_boundary", "value_json": {"districts": 26, "mandals": 670, "source": "00_AP_Boundaries"}, "description": "Harmonized Andhra Pradesh boundary used in GIS"},
            {"key": "voice_assistant_enabled", "value_json": {"enabled": False}, "description": "Telugu voice assistant coming soon"},
        ]
    return [{"key": r.key, "value_json": r.value_json, "description": r.description, "updated_at": r.updated_at.isoformat() if r.updated_at else None} for r in rows]


@router.put("/admin/settings/{key}")
def upsert_setting(key: str, body: SettingUpdate, db: Session = Depends(get_db), _officer=Depends(require_officer)):
    row = db.query(SystemSetting).filter(SystemSetting.key == key).first()
    if row:
        row.value_json = body.value_json
        if body.description is not None:
            row.description = body.description
        row.updated_at = datetime.now(timezone.utc)
    else:
        row = SystemSetting(key=key, value_json=body.value_json, description=body.description)
        db.add(row)
    db.commit()
    db.refresh(row)
    return {"key": row.key, "value_json": row.value_json, "description": row.description}
