"""AquaWater modular service — real DB queries for Datasets 02, 03, 06, 09, 26, 28."""

from __future__ import annotations

from typing import Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.phase2_entities import (
    APConservationSummary,
    APDisasterEvent,
    APDistrictRainfall30d,
    APIrrigationProject,
    APMITankDistrict,
    APReservoirSnapshot,
    APWeatherForecast,
)


def _norm_like(term: Optional[str]) -> Optional[str]:
    if not term:
        return None
    t = term.strip()
    return f"%{t}%" if t else None


def get_aquawater_overview(db: Session, district: Optional[str] = None) -> dict:
    res_q = db.query(APReservoirSnapshot)
    tank_q = db.query(APMITankDistrict)
    dis_q = db.query(APDisasterEvent)
    fc_q = db.query(APWeatherForecast)
    like = _norm_like(district)
    if like:
        res_q = res_q.filter(APReservoirSnapshot.district.ilike(like))
        tank_q = tank_q.filter(APMITankDistrict.district.ilike(like))
        fc_q = fc_q.filter(APWeatherForecast.district.ilike(like))

    reservoirs = res_q.order_by(APReservoirSnapshot.gross_capacity_tmc.desc().nullslast()).all()
    mi_tanks = tank_q.order_by(APMITankDistrict.district.asc()).all()
    cons = db.query(APConservationSummary).order_by(APConservationSummary.feature_count.desc()).all()
    projects = db.query(APIrrigationProject).order_by(APIrrigationProject.pct_work_done.desc().nullslast()).all()
    dis_q = dis_q.filter(
        APDisasterEvent.ap_relevance.ilike("%AP%")
        | APDisasterEvent.ap_relevance.ilike("%Andhra%")
        | APDisasterEvent.event_name.ilike("%India%")
        | APDisasterEvent.event_name.ilike("%Andhra%")
        | APDisasterEvent.event_name.ilike("%Bay of Bengal%")
        | APDisasterEvent.event_name.ilike("%Cyclone%")
    )
    disasters = dis_q.order_by(APDisasterEvent.start_date.desc().nullslast()).limit(25).all()
    forecasts = fc_q.order_by(APWeatherForecast.valid_date.asc()).limit(35).all()

    rain_q = db.query(APDistrictRainfall30d)
    if like:
        rain_q = rain_q.filter(APDistrictRainfall30d.district.ilike(like))
    rain_rows = rain_q.order_by(APDistrictRainfall30d.obs_date.asc()).all()
    rain_by_day: dict[str, list[float]] = {}
    for rr in rain_rows:
        if rr.rainfall_mm is not None:
            rain_by_day.setdefault(rr.obs_date, []).append(float(rr.rainfall_mm))
    rainfall_trend_30d = [
        {"date": d, "rainfall_mm": round(sum(vs) / len(vs), 2)}
        for d, vs in sorted(rain_by_day.items())
    ]
    rainfall_30d_total_mm = round(sum(x["rainfall_mm"] for x in rainfall_trend_30d), 1) if rainfall_trend_30d else None

    total_res_cap = round(sum(r.gross_capacity_tmc or 0 for r in reservoirs), 2)
    total_res_cur = round(sum(r.current_storage_tmc or 0 for r in reservoirs), 2)
    res_fill_pct = round((total_res_cur / total_res_cap) * 100, 1) if total_res_cap > 0 else None

    total_tank_count = sum(t.total_tanks or 0 for t in mi_tanks)
    total_tank_cap = round(sum(t.storage_capacity_tmc or 0 for t in mi_tanks), 2)
    total_tank_cur = round(sum(t.current_storage_tmc or 0 for t in mi_tanks), 2)
    tank_fill_pct = round((total_tank_cur / total_tank_cap) * 100, 1) if total_tank_cap > 0 else None

    total_cons_structures = sum(c.feature_count or 0 for c in cons)

    # Evidence-based surface water stress indicator (never guessed when empty)
    stress_label = "Unavailable"
    if res_fill_pct is not None or tank_fill_pct is not None:
        basis = tank_fill_pct if (district and tank_fill_pct is not None) else (res_fill_pct if res_fill_pct is not None else tank_fill_pct)
        if basis is not None:
            if basis < 25:
                stress_label = "High Surface Storage Stress (<25% filled)"
            elif basis < 50:
                stress_label = "Moderate Watch (25–50% filled)"
            else:
                stress_label = "Adequate Storage (≥50% filled)"

    return {
        "district_filter": district or "All Andhra Pradesh",
        "kpis": {
            "reservoir_count": len(reservoirs),
            "reservoir_gross_tmc": total_res_cap,
            "reservoir_current_tmc": total_res_cur,
            "reservoir_fill_pct": res_fill_pct,
            "mi_tank_count": total_tank_count,
            "mi_tank_capacity_tmc": total_tank_cap,
            "mi_tank_current_tmc": total_tank_cur,
            "mi_tank_fill_pct": tank_fill_pct,
            "conservation_structures_total": total_cons_structures,
            "irrigation_projects_count": len(projects),
            "disaster_events_count": len(disasters),
            "rainfall_30d_mm": rainfall_30d_total_mm,
            "surface_stress_indicator": stress_label,
        },
        "rainfall_trend_30d": rainfall_trend_30d,
        "provenance": {
            "reservoirs": {"dataset": "APWRIMS Reservoirs", "label": "Measured" if reservoirs else "Unavailable"},
            "mi_tanks": {"dataset": "APWRIMS Minor Irrigation Tanks", "label": "Official estimate" if mi_tanks else "Unavailable"},
            "conservation": {"dataset": "APWRIMS Water Conservation Structures", "label": "Official estimate" if cons else "Unavailable"},
            "projects": {"dataset": "AP Socio-Economic Survey Irrigation Projects (2024-25)", "label": "Official estimate" if projects else "Unavailable"},
            "disasters": {"dataset": "GDACS / GLIDE Flood, Cyclone & Drought Events", "label": "Official estimate" if disasters else "Unavailable"},
            "forecast": {"dataset": "Open-Meteo Weather Forecast", "label": "Model estimate" if forecasts else "Unavailable"},
        },
        "reservoirs": [
            {
                "id": r.id,
                "name": r.reservoir_name,
                "basin": r.basin,
                "district": r.district,
                "frl_ft": r.frl_ft,
                "gross_capacity_tmc": r.gross_capacity_tmc,
                "current_level_ft": r.current_level_ft,
                "current_storage_tmc": r.current_storage_tmc,
                "fill_pct": round((r.current_storage_tmc / r.gross_capacity_tmc) * 100, 1)
                if (r.current_storage_tmc is not None and r.gross_capacity_tmc and r.gross_capacity_tmc > 0)
                else None,
                "inflow_cusecs": r.inflow_cusecs,
                "outflow_cusecs": r.outflow_cusecs,
                "observed_at": r.observed_at_text or r.snapshot_label,
            }
            for r in reservoirs[:60]
        ],
        "mi_tanks": [
            {
                "district": t.district,
                "total_tanks": t.total_tanks,
                "storage_capacity_tmc": t.storage_capacity_tmc,
                "current_storage_tmc": t.current_storage_tmc,
                "fill_pct": t.fill_pct,
                "tanks_full": t.tanks_full,
                "tanks_75pct": t.tanks_75pct,
                "tanks_50pct": t.tanks_50pct,
                "tanks_25pct": t.tanks_25pct,
                "tanks_0pct": t.tanks_0pct,
                "snapshot": t.snapshot_label,
            }
            for t in mi_tanks
        ],
        "conservation_structures": [
            {
                "category": c.category,
                "source_file": c.source_file,
                "feature_count": c.feature_count,
                "valid_ap_coords": c.valid_ap_coords,
                "with_capacity": c.with_capacity,
                "distinct_districts": c.distinct_districts,
            }
            for c in cons
        ],
        "irrigation_projects": [
            {
                "project_name": p.project_name,
                "category": p.category,
                "district_location": p.district_location,
                "river_source": p.river_source,
                "pct_work_done": p.pct_work_done,
                "operational_status": p.operational_status,
                "new_ayacut_acres": p.new_ayacut_acres,
                "stabilized_ayacut_acres": p.stabilized_ayacut_acres,
            }
            for p in projects[:50]
        ],
        "disasters": [
            {
                "event_id": d.event_id,
                "hazard_type": d.hazard_type,
                "event_name": d.event_name,
                "start_date": d.start_date,
                "end_date": d.end_date,
                "alert_level": d.alert_level,
                "severity_summary": d.severity_summary,
                "ap_relevance": d.ap_relevance,
                "source": d.source,
                "report_url": d.report_url,
            }
            for d in disasters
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
            for f in forecasts
        ],
    }
