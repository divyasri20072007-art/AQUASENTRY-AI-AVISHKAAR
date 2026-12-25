"""Shared cross-module water intelligence layer (AquaWater + AquaGround + AquaAgri)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.phase2_entities import (
    APCGWBWell,
    APConservationSummary,
    APDisasterEvent,
    APDistrict,
    APDistrictEnvironment,
    APDistrictRainfall30d,
    APDistrictRemoteSensing,
    APGroundwaterDistrict,
    APIrrigationCoverage,
    APMarketPrice,
    APReservoirSnapshot,
    APSoilMoistureDistrict,
    APWeatherForecast,
)


def _norm(name: str | None) -> str:
    return (name or "").replace("(District)", "").strip()


def get_shared_intelligence(db: Session, district: str = "Srikakulam") -> dict[str, Any]:
    """Join Rainfall + Surface Water + Groundwater + Soil Moisture + Agri Demand transparently."""
    dist = _norm(district) or "Srikakulam"
    dist_row = db.query(APDistrict).filter(APDistrict.district_name.ilike(f"%{dist}%")).first()
    canonical = dist_row.district_name if dist_row else dist

    # Surface water (D02 Reservoirs, D06 Conservation, D28 Disasters)
    reservoirs = db.query(APReservoirSnapshot).filter(APReservoirSnapshot.district.ilike(f"%{canonical}%")).all()
    res_cur = round(sum(r.current_storage_tmc or 0 for r in reservoirs), 2) if reservoirs else None
    res_gross = round(sum(r.gross_capacity_tmc or 0 for r in reservoirs), 2) if reservoirs else None
    res_fill = round((res_cur / res_gross) * 100, 1) if (res_cur is not None and res_gross and res_gross > 0) else None
    res_obs_dates = sorted({r.snapshot_label for r in reservoirs if r.snapshot_label})

    cons_total = db.query(func.sum(APConservationSummary.feature_count)).scalar() or 0
    disasters_count = (
        db.query(func.count(APDisasterEvent.id))
        .filter(
            (APDisasterEvent.ap_relevance.ilike("%Andhra%"))
            | (APDisasterEvent.ap_relevance.ilike("%India%"))
            | (APDisasterEvent.event_name.ilike("%Andhra%"))
            | (APDisasterEvent.hazard_type == "TC")
        )
        .scalar()
        or 0
    )

    # Rainfall & Forecast context (D01 / D26 Open-Meteo grid)
    rain_rows = (
        db.query(APDistrictRainfall30d)
        .filter(APDistrictRainfall30d.district.ilike(f"%{canonical}%"))
        .order_by(APDistrictRainfall30d.obs_date.asc())
        .all()
    )
    rain_30d_mm = round(sum(r.rainfall_mm or 0 for r in rain_rows), 2) if rain_rows else None
    rain_period = f"{rain_rows[0].obs_date} to {rain_rows[-1].obs_date}" if rain_rows else None

    fc_rows = (
        db.query(APWeatherForecast)
        .filter(APWeatherForecast.district.ilike(f"%{canonical}%"))
        .order_by(APWeatherForecast.valid_date.asc())
        .all()
    )
    fc_7d_mm = round(sum(r.precipitation_mm or 0 for r in fc_rows), 2) if fc_rows else None

    # Groundwater (D04 APWRIMS + D29 CGWB wells)
    gw_dist = db.query(APGroundwaterDistrict).filter(APGroundwaterDistrict.district.ilike(f"%{canonical}%")).first()
    wells = db.query(APCGWBWell).filter(APCGWBWell.district.ilike(f"%{canonical}%")).all()
    well_depths = [w.water_level_mbgl for w in wells if w.water_level_mbgl is not None]
    avg_well_depth = round(sum(well_depths) / len(well_depths), 2) if well_depths else None
    deep_wells = sum(1 for d in well_depths if d >= 15.0)
    watch_wells = sum(1 for d in well_depths if 8.0 <= d < 15.0)

    # Soil Moisture (D05) & Remote Sensing (D23 ET/PET, D27 NDVI)
    sm = db.query(APSoilMoistureDistrict).filter(APSoilMoistureDistrict.district.ilike(f"%{canonical}%")).first()
    rs = db.query(APDistrictRemoteSensing).filter(APDistrictRemoteSensing.district_name.ilike(f"%{canonical}%")).first()
    env = db.query(APDistrictEnvironment).filter(APDistrictEnvironment.district_name.ilike(f"%{canonical}%")).first()

    # Agricultural Coverage (D22) & Market Records (D21)
    irr_rows = db.query(APIrrigationCoverage).filter(APIrrigationCoverage.district.ilike(f"%{canonical}%")).all()
    net_irr = next((r for r in irr_rows if "net" in (r.metric_type or "").lower()), None)
    gross_irr = next((r for r in irr_rows if "gross" in (r.metric_type or "").lower()), None)
    market_count = (
        db.query(func.count(APMarketPrice.id))
        .filter(APMarketPrice.district.ilike(f"%{canonical}%"))
        .scalar()
        or 0
    )

    # Evidence-based cross-module relationships (NO invented AI scores)
    insights: list[dict[str, str]] = []
    missing_inputs: list[str] = []

    if rain_30d_mm is not None and avg_well_depth is not None:
        if rain_30d_mm < 25 and avg_well_depth >= 8.0:
            insights.append({
                "link": "Rainfall → Groundwater",
                "finding": f"Low 30-day district rainfall ({rain_30d_mm} mm) coincides with moderate/deep CGWB average depth ({avg_well_depth} m bgl). Prioritize recharge check-dams and reduce deep pumping.",
                "label": "Model estimate",
            })
        elif rain_30d_mm >= 50 and avg_well_depth < 8.0:
            insights.append({
                "link": "Rainfall → Groundwater",
                "finding": f"Recent rainfall ({rain_30d_mm} mm over 30d) aligns with healthy shallow CGWB average depth ({avg_well_depth} m bgl).",
                "label": "Measured",
            })
        else:
            insights.append({
                "link": "Rainfall → Groundwater",
                "finding": f"30-day rainfall is {rain_30d_mm} mm alongside CGWB average depth of {avg_well_depth} m bgl ({watch_wells} watch, {deep_wells} high-risk wells ≥15 m).",
                "label": "Official estimate",
            })
    else:
        missing_inputs.append("Complete district rainfall or CGWB well depths for rainfall-groundwater linkage.")

    if rs and rs.et_actual_mm_yr is not None and rs.pet_mm_yr is not None and rs.pet_mm_yr > 0:
        ratio = round((rs.et_actual_mm_yr / rs.pet_mm_yr) * 100, 1)
        insights.append({
            "link": "Evapotranspiration → Crop Irrigation Demand",
            "finding": f"MOD16A3GF actual ET ({rs.et_actual_mm_yr} mm/yr) is {ratio}% of PET ({rs.pet_mm_yr} mm/yr); lower ratio signals seasonal moisture stress requiring drip/deficit irrigation planning.",
            "label": "Model estimate",
        })
    else:
        missing_inputs.append("MODIS ET/PET raster values missing for this district.")

    if sm and sm.sm_30cm_pct is not None and gross_irr and gross_irr.total_lakh_ha is not None:
        insights.append({
            "link": "Soil Moisture → Agricultural Extraction Pressure",
            "finding": f"Root-zone 30 cm soil moisture is {sm.sm_30cm_pct}% with {gross_irr.total_lakh_ha} lakh ha gross irrigated area (canals {gross_irr.canals_lakh_ha if gross_irr.canals_lakh_ha is not None else '—'}, wells {gross_irr.wells_lakh_ha if gross_irr.wells_lakh_ha is not None else '—'} lakh ha) — compare against well depth before shifting to water-intensive crops.",
            "label": "Official estimate",
        })

    if res_fill is not None:
        insights.append({
            "link": "Surface Storage → Seasonal Planning",
            "finding": f"{len(reservoirs)} tracked district reservoir(s) hold {res_cur} / {res_gross} TMC ({res_fill}% full), providing direct surface-water buffer context for canal command areas.",
            "label": "Measured",
        })
    else:
        missing_inputs.append(f"No major reservoir snapshot mapped directly inside {canonical} district boundary.")

    if market_count == 0:
        missing_inputs.append(f"Agmarknet Market Prices rows use erstwhile 13-district names; no direct match for '{canonical}'.")

    return {
        "district": canonical,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "resolution_note": "District-level synthesis across verified datasets. Not a village-level direct measurement.",
        "modules": {
            "aquawater": {
                "reservoir_count": len(reservoirs),
                "reservoir_current_tmc": res_cur,
                "reservoir_gross_tmc": res_gross,
                "reservoir_fill_pct": res_fill,
                "reservoir_obs_dates": res_obs_dates,
                "state_conservation_structures_d06": int(cons_total),
                "india_ap_disaster_logs_d28": int(disasters_count),
                "rain_30d_mm": rain_30d_mm,
                "rain_period": rain_period,
                "forecast_7d_mm": fc_7d_mm,
            },
            "aquaground": {
                "cgwb_well_count": len(wells),
                "avg_cgwb_depth_mbgl": avg_well_depth,
                "watch_wells_8_15m": watch_wells,
                "high_risk_wells_15m": deep_wells,
                "apwrims_current_mbgl": gw_dist.current_mbgl if gw_dist else None,
                "apwrims_obs_date": gw_dist.snapshot_label if gw_dist else None,
                "slope_mean_deg": env.slope_mean_deg if env else None,
            },
            "aquaagri": {
                "soil_moisture_30cm_pct": sm.sm_30cm_pct if sm else None,
                "et_actual_mm_yr": rs.et_actual_mm_yr if rs else None,
                "pet_mm_yr": rs.pet_mm_yr if rs else None,
                "ndvi_mean": rs.ndvi_mean if rs else None,
                "net_irrigated_lakh_ha": net_irr.total_lakh_ha if net_irr else None,
                "gross_irrigated_lakh_ha": gross_irr.total_lakh_ha if gross_irr else None,
                "market_price_records": int(market_count),
            },
        },
        "cross_module_insights": insights,
        "missing_inputs": missing_inputs,
        "methodology": (
            "Rule-based transparent join of SQLite tables populated from official APWRIMS, CGWB, "
            "Open-Meteo, NASA MODIS (MOD16A3GF/MOD13Q1), Agmarknet, and GDACS sources. "
            "No composite synthetic score is invented."
        ),
    }
