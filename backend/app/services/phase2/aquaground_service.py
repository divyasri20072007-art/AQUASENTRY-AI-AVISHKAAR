"""AquaGround modular service — real DB queries for Datasets 04, 11, 14, 18, 29."""

from __future__ import annotations

from typing import Optional

from sqlalchemy.orm import Session

from app.models.phase2_entities import (
    APAquiferUnit,
    APCGWBWell,
    APDistrictEnvironment,
    APGroundwaterAPT,
    APGroundwaterDistrict,
)


def _classify_depth(mbgl: Optional[float]) -> str:
    if mbgl is None:
        return "Unavailable"
    if mbgl >= 15:
        return "High depletion risk (≥15 m bgl)"
    if mbgl >= 8:
        return "Moderate watch (8–15 m bgl)"
    return "Healthy shallow table (<8 m bgl)"


def get_aquaground_overview(db: Session, district: Optional[str] = None, well_limit: int = 250) -> dict:
    gw_q = db.query(APGroundwaterDistrict)
    apt_q = db.query(APGroundwaterAPT)
    well_q = db.query(APCGWBWell)
    env_q = db.query(APDistrictEnvironment)

    if district and district.strip():
        like = f"%{district.strip()}%"
        gw_q = gw_q.filter(APGroundwaterDistrict.district.ilike(like))
        apt_q = apt_q.filter(APGroundwaterAPT.district.ilike(like))
        well_q = well_q.filter(APCGWBWell.district.ilike(like))
        env_q = env_q.filter(APDistrictEnvironment.district_name.ilike(like))

    gw_rows = gw_q.order_by(APGroundwaterDistrict.current_mbgl.desc().nullslast()).all()
    apt_rows = apt_q.order_by(APGroundwaterAPT.district.asc()).all()
    wells = well_q.order_by(APCGWBWell.water_level_mbgl.desc().nullslast()).limit(well_limit).all()
    total_wells_matching = well_q.count()
    aquifers = db.query(APAquiferUnit).limit(60).all()
    envs = env_q.order_by(APDistrictEnvironment.district_name.asc()).all()

    valid_depths = [w.water_level_mbgl for w in wells if w.water_level_mbgl is not None]
    avg_well_depth = round(sum(valid_depths) / len(valid_depths), 2) if valid_depths else None
    high_risk_wells = sum(1 for d in valid_depths if d >= 15)
    moderate_wells = sum(1 for d in valid_depths if 8 <= d < 15)
    healthy_wells = sum(1 for d in valid_depths if d < 8)

    # Evidence-based borewell warning summary (never invents missing depths)
    warning_msg = "Unavailable — no groundwater monitoring wells matched."
    if valid_depths:
        pct_high = round((high_risk_wells / len(valid_depths)) * 100, 1)
        if pct_high >= 25:
            warning_msg = f"High Borewell Stress: {high_risk_wells}/{len(valid_depths)} CGWB wells ({pct_high}%) are ≥15 m bgl."
        elif pct_high >= 10:
            warning_msg = f"Moderate Caution: {high_risk_wells}/{len(valid_depths)} CGWB wells ({pct_high}%) exceed 15 m bgl."
        else:
            warning_msg = f"Low Overall Depletion: {healthy_wells}/{len(valid_depths)} CGWB wells are shallower than 8 m bgl."

    return {
        "district_filter": district or "All Andhra Pradesh",
        "kpis": {
            "cgwb_wells_total": total_wells_matching,
            "avg_cgwb_depth_mbgl": avg_well_depth,
            "high_risk_wells_15m": high_risk_wells,
            "moderate_wells_8_15m": moderate_wells,
            "healthy_wells_lt8m": healthy_wells,
            "apwrims_districts_count": len(gw_rows),
            "apt_stations_count": len(apt_rows),
            "aquifer_units_count": db.query(APAquiferUnit).count(),
            "borewell_warning": warning_msg,
        },
        "provenance": {
            "district_levels": {"dataset": "APWRIMS District Groundwater Levels (Dec 2026)", "label": "Measured" if gw_rows else "Unavailable"},
            "cgwb_wells": {"dataset": "CGWB Monitoring Wells (Jan 2026)", "label": "Measured" if wells else "Unavailable"},
            "apt_stations": {"dataset": "APWRIMS Aquifer Performance Test Stations", "label": "Measured" if apt_rows else "Unavailable"},
            "aquifers": {"dataset": "CGWB Major Aquifers", "label": "Official estimate" if aquifers else "Unavailable"},
            "terrain_soil": {"dataset": "SRTM Terrain & SoilGrids", "label": "Model estimate" if envs else "Unavailable"},
        },
        "district_levels": [
            {
                "district": g.district,
                "current_mbgl": g.current_mbgl,
                "last_year_mbgl": g.last_year_mbgl,
                "pre_monsoon_mbgl": g.pre_monsoon_mbgl,
                "post_monsoon_mbgl": g.post_monsoon_mbgl,
                "available_gw_tmc": g.available_gw_tmc,
                "risk": _classify_depth(g.current_mbgl),
                "snapshot": g.snapshot_label,
            }
            for g in gw_rows
        ],
        "cgwb_wells": [
            {
                "well_id": w.well_id,
                "well_name": w.well_name,
                "district": w.district,
                "mandal": w.mandal,
                "latitude": w.latitude,
                "longitude": w.longitude,
                "water_level_mbgl": w.water_level_mbgl,
                "observation_date": w.observation_date.isoformat() if w.observation_date else None,
                "risk": _classify_depth(w.water_level_mbgl),
                "well_type": w.well_type,
            }
            for w in wells
        ],
        "apt_stations": [
            {
                "apt_name": a.apt_name,
                "district": a.district,
                "mandal": a.mandal,
                "geology": a.geology,
                "static_water_level_mbgl": a.static_water_level_mbgl,
                "discharge_lps": a.discharge_lps,
            }
            for a in apt_rows
        ],
        "aquifers": [
            {
                "code": aq.aquifer_code,
                "name": aq.aquifer_name,
                "system": aq.aquifer_system,
                "type": aq.aquifer_type,
                "depth_zone_m": aq.depth_zone_m,
                "yield_m3_per_day": aq.yield_m3_per_day,
                "transmissivity_m2_day": aq.transmissivity_m2_day,
            }
            for aq in aquifers
        ],
        "terrain_soil": [
            {
                "district": e.district_name,
                "slope_mean_deg": e.slope_mean_deg,
                "slope_max_deg": e.slope_max_deg,
                "tri_mean_m": e.tri_mean_m,
                "usda_texture_class": e.usda_texture_class,
                "sand_pct": e.sand_pct,
                "silt_pct": e.silt_pct,
                "clay_pct": e.clay_pct,
                "ph_h2o": e.ph_h2o,
            }
            for e in envs
        ],
        "private_borewells_note": (
            "CGWB Monitoring Wells data contains official CGWB stations ONLY (~593 stations). "
            "Individual private agricultural borewells are NOT publicly released; AP Socio-Economic Survey 2024-25 reports ~19 lakh aggregate only."
        ),
    }
