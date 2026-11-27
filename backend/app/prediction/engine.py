"""AquaPredict: Transparent water-balance shortage prediction engine.

Key guarantees:
- Works completely independently without requiring any photograph.
- Respects Open-Meteo's actual weather forecast horizon (max 16 days).
  Any days beyond 16 days are clearly labeled as an assumption-based scenario projection.
- Never invents groundwater observations when none exist.
- Only invokes scikit-learn ML if >= 30 genuine historical labelled observations exist;
  never trains on fabricated data and claims real-world accuracy.
"""

from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.models.entities import (
    GroundwaterObservation,
    Prediction,
    RainfallObservation,
    RiskAssessment,
    StorageInfo,
    Village,
    WaterDemand,
    WaterSupply,
)
from app.services.groundwater_service import compute_groundwater_summary
from app.services.weather_service import (
    OPEN_METEO_FORECAST_MAX_DAYS,
    ExternalWeatherError,
    fetch_open_meteo_forecast,
    fetch_open_meteo_historical,
)

HEURISTIC_SCORE_METHODOLOGY = (
    "Documented Heuristic Water-Stress Score (0-100, NOT a statistically validated probability). "
    "Weights: Supply-Demand Gap (up to 35 pts) + Storage Buffer Days Remaining (up to 25 pts) + "
    "Rainfall Deficit & Heat/ET0 Stress (up to 20 pts) + Groundwater Level & Trend (up to 20 pts), "
    "normalized across available non-missing indicators."
)


def classify_risk(score: float) -> str:
    if score < 25.0:
        return "Low"
    if score < 50.0:
        return "Moderate"
    if score < 75.0:
        return "High"
    return "Critical"


async def run_water_shortage_prediction(
    db: Session,
    village: Village,
    forecast_days: int = 7,
    daily_demand_override: Optional[float] = None,
    daily_supply_override: Optional[float] = None,
    available_storage_override: Optional[float] = None,
    total_capacity_override: Optional[float] = None,
    use_cached_weather_if_offline: bool = False,
    assume_dry_extended_scenario: bool = False,
    try_ml_if_eligible: bool = True,
) -> Dict[str, Any]:
    """Run transparent water-balance shortage prediction for a village."""
    today = date.today()
    missing_data: List[str] = []
    weather_errors: List[str] = []

    # 1. Persist user-entered demand/supply/storage overrides if provided
    if daily_demand_override is not None:
        db.add(
            WaterDemand(
                village_id=village.id,
                observation_date=today,
                daily_demand_liters=daily_demand_override,
                data_source="Prediction Input (User Entered)",
                provenance_type="user_entered",
                is_simulated=False,
            )
        )
    if daily_supply_override is not None:
        db.add(
            WaterSupply(
                village_id=village.id,
                observation_date=today,
                daily_supply_liters=daily_supply_override,
                data_source="Prediction Input (User Entered)",
                provenance_type="user_entered",
                is_simulated=False,
            )
        )
    if available_storage_override is not None:
        cap = total_capacity_override or max(available_storage_override, 1.0)
        db.add(
            StorageInfo(
                village_id=village.id,
                observation_date=today,
                total_capacity_liters=cap,
                available_storage_liters=available_storage_override,
                data_source="Prediction Input (User Entered)",
                provenance_type="user_entered",
                is_simulated=False,
            )
        )
    db.commit()

    # 2. Fetch or load weather data (respecting 16-day forecast API limit)
    actual_weather_days = min(forecast_days, OPEN_METEO_FORECAST_MAX_DAYS)
    is_extended_scenario = forecast_days > OPEN_METEO_FORECAST_MAX_DAYS

    hist_rows: List[RainfallObservation] = []
    fcst_rows: List[RainfallObservation] = []

    if not village.is_demo_scenario:
        try:
            await fetch_open_meteo_historical(db, village, today - timedelta(days=30), today - timedelta(days=2))
        except ExternalWeatherError as exc:
            weather_errors.append(str(exc))

        try:
            await fetch_open_meteo_forecast(db, village, days=actual_weather_days)
        except ExternalWeatherError as exc:
            weather_errors.append(str(exc))

    all_rain = (
        db.query(RainfallObservation)
        .filter(RainfallObservation.village_id == village.id)
        .order_by(RainfallObservation.observation_date.asc())
        .all()
    )

    hist_rows = [r for r in all_rain if r.observation_date <= today and (r.record_type in ("historical", "simulated_demo"))]
    fcst_rows = [r for r in all_rain if r.observation_date > today and (r.record_type in ("forecast", "simulated_demo"))]

    if weather_errors and not use_cached_weather_if_offline and not hist_rows and not fcst_rows:
        raise ExternalWeatherError(
            "Weather API",
            " | ".join(weather_errors) + " (No cached or CSV rainfall data available for this village.)",
        )

    is_simulated_any = village.is_demo_scenario or any(r.is_simulated for r in hist_rows + fcst_rows)

    recent_hist = hist_rows[-14:] if hist_rows else []
    rainfall_recent_mm = round(sum(r.rainfall_mm for r in recent_hist), 2) if recent_hist else None
    if rainfall_recent_mm is None:
        missing_data.append("Historical rainfall records (last 14 days)")

    fcst_slice = fcst_rows[:actual_weather_days]
    rainfall_forecast_mm = round(sum(r.rainfall_mm for r in fcst_slice), 2) if fcst_slice else None
    if rainfall_forecast_mm is None:
        missing_data.append("Weather forecast rainfall (Open-Meteo unavailable & no cached forecast)")

    avg_tmax = None
    tmax_vals = [r.temperature_max_c for r in (fcst_slice or recent_hist) if r.temperature_max_c is not None]
    if tmax_vals:
        avg_tmax = round(sum(tmax_vals) / len(tmax_vals), 1)

    # Srikakulam district seasonal reference baseline (~45 mm per 14 days in non-peak / ~15 mm dry season reference)
    reference_14d_mm = 35.0
    rainfall_anomaly_pct = (
        round(((rainfall_recent_mm - reference_14d_mm) / reference_14d_mm) * 100.0, 1)
        if rainfall_recent_mm is not None
        else None
    )

    # 3. Groundwater summary (never invented)
    gw_summary = compute_groundwater_summary(db, village, include_simulated=True)
    gw_latest_mbgl = None
    gw_delta_mbgl = gw_summary.get("level_change_mbgl")
    if gw_summary["status"] == "AVAILABLE" and gw_summary["latest_observation"]:
        gw_latest_mbgl = gw_summary["latest_observation"]["water_level_mbgl"]
        is_simulated_any = is_simulated_any or gw_summary["contains_simulated_data"]
    else:
        missing_data.append("Verified groundwater-level observation (m bgl)")

    # 4. Demand, Supply & Storage
    latest_demand = (
        db.query(WaterDemand)
        .filter(WaterDemand.village_id == village.id)
        .order_by(WaterDemand.observation_date.desc(), WaterDemand.id.desc())
        .first()
    )
    latest_supply = (
        db.query(WaterSupply)
        .filter(WaterSupply.village_id == village.id)
        .order_by(WaterSupply.observation_date.desc(), WaterSupply.id.desc())
        .first()
    )
    latest_storage = (
        db.query(StorageInfo)
        .filter(StorageInfo.village_id == village.id)
        .order_by(StorageInfo.observation_date.desc(), StorageInfo.id.desc())
        .first()
    )

    demand_lpd = latest_demand.daily_demand_liters if latest_demand else None
    supply_lpd = latest_supply.daily_supply_liters if latest_supply else None
    storage_avail = latest_storage.available_storage_liters if latest_storage else None
    storage_cap = latest_storage.total_capacity_liters if latest_storage else None

    if latest_demand and latest_demand.is_simulated:
        is_simulated_any = True
    if latest_supply and latest_supply.is_simulated:
        is_simulated_any = True
    if latest_storage and latest_storage.is_simulated:
        is_simulated_any = True

    if demand_lpd is None:
        missing_data.append("Village daily water demand (liters/day)")
    if supply_lpd is None:
        missing_data.append("Village daily water supply (liters/day)")
    if storage_avail is None:
        missing_data.append("Available tank/reservoir storage (liters)")

    supply_demand_gap = round(supply_lpd - demand_lpd, 1) if (supply_lpd is not None and demand_lpd is not None) else None

    storage_days_remaining: Optional[float] = None
    if storage_avail is not None and supply_demand_gap is not None and supply_demand_gap < 0:
        storage_days_remaining = round(storage_avail / abs(supply_demand_gap), 1)

    # 5. Transparent heuristic risk scoring (0-100) across available components
    weighted_points = 0.0
    available_weight = 0.0
    contributing_factors: List[Dict[str, Any]] = []

    # Component A: Supply-Demand Gap (35 pts max)
    if supply_demand_gap is not None and demand_lpd and demand_lpd > 0:
        available_weight += 35.0
        if supply_demand_gap < 0:
            deficit_ratio = min(1.0, abs(supply_demand_gap) / demand_lpd)
            pts = round(10.0 + 25.0 * deficit_ratio, 1)
            contributing_factors.append(
                {
                    "factor": "Daily Supply-Demand Deficit",
                    "impact": "High" if deficit_ratio >= 0.25 else "Moderate",
                    "points": pts,
                    "max_points": 35.0,
                    "detail": f"Supply ({supply_lpd:,.0f} L/day) is below demand ({demand_lpd:,.0f} L/day) by {abs(supply_demand_gap):,.0f} L/day ({deficit_ratio*100:.1f}%).",
                }
            )
        else:
            pts = 3.0
            contributing_factors.append(
                {
                    "factor": "Daily Supply-Demand Balance",
                    "impact": "Low (Favorable)",
                    "points": pts,
                    "max_points": 35.0,
                    "detail": f"Daily supply exceeds demand by +{supply_demand_gap:,.0f} L/day.",
                }
            )
        weighted_points += pts

    # Component B: Storage Buffer (25 pts max)
    if storage_avail is not None:
        available_weight += 25.0
        fill_pct = (storage_avail / storage_cap * 100.0) if (storage_cap and storage_cap > 0) else None
        if storage_days_remaining is not None:
            if storage_days_remaining <= 2.0:
                pts = 25.0
            elif storage_days_remaining <= 5.0:
                pts = 18.0
            elif storage_days_remaining <= 10.0:
                pts = 11.0
            else:
                pts = 4.0
            detail = f"Available storage ({storage_avail:,.0f} L) covers ~{storage_days_remaining:.1f} day(s) of current daily deficit."
        elif fill_pct is not None:
            pts = round(max(2.0, (1.0 - min(fill_pct, 100.0) / 100.0) * 22.0), 1)
            detail = f"Storage is at {fill_pct:.1f}% capacity ({storage_avail:,.0f} L) with no daily supply deficit."
        else:
            pts = 6.0
            detail = f"Available storage reported at {storage_avail:,.0f} L."
        weighted_points += pts
        contributing_factors.append(
            {
                "factor": "Available Storage Buffer",
                "impact": "High" if pts >= 18 else ("Moderate" if pts >= 10 else "Low"),
                "points": pts,
                "max_points": 25.0,
                "detail": detail,
            }
        )

    # Component C: Rainfall & Heat Stress (20 pts max)
    if rainfall_recent_mm is not None or rainfall_forecast_mm is not None:
        available_weight += 20.0
        combined_rain = (rainfall_recent_mm or 0.0) + (rainfall_forecast_mm or 0.0)
        if combined_rain < 5.0:
            rain_pts = 15.0
        elif combined_rain < 20.0:
            rain_pts = 10.0
        elif combined_rain < 50.0:
            rain_pts = 5.0
        else:
            rain_pts = 1.5

        heat_pts = 5.0 if (avg_tmax is not None and avg_tmax >= 37.0) else (2.5 if (avg_tmax is not None and avg_tmax >= 34.0) else 0.5)
        pts = min(20.0, round(rain_pts + heat_pts, 1))
        weighted_points += pts
        contributing_factors.append(
            {
                "factor": "Rainfall Deficit & Temperature Stress",
                "impact": "High" if pts >= 15 else ("Moderate" if pts >= 9 else "Low"),
                "points": pts,
                "max_points": 20.0,
                "detail": (
                    f"Recent 14d rainfall: {rainfall_recent_mm if rainfall_recent_mm is not None else 'N/A'} mm; "
                    f"Forecast rainfall: {rainfall_forecast_mm if rainfall_forecast_mm is not None else 'N/A'} mm; "
                    f"Avg Tmax: {avg_tmax if avg_tmax is not None else 'N/A'} °C."
                ),
            }
        )

    # Component D: Groundwater Level & Trend (20 pts max)
    if gw_latest_mbgl is not None:
        available_weight += 20.0
        depth_pts = 12.0 if gw_latest_mbgl >= 10.0 else (8.0 if gw_latest_mbgl >= 6.5 else 3.0)
        trend_pts = 0.0
        if gw_delta_mbgl is not None:
            if gw_delta_mbgl >= 1.0:
                trend_pts = 8.0
            elif gw_delta_mbgl >= 0.3:
                trend_pts = 5.0
            elif gw_delta_mbgl < -0.25:
                trend_pts = -1.5
        pts = round(max(1.0, min(20.0, depth_pts + trend_pts)), 1)
        weighted_points += pts
        contributing_factors.append(
            {
                "factor": "Groundwater Depth & Trend",
                "impact": "High" if pts >= 14 else ("Moderate" if pts >= 8 else "Low"),
                "points": pts,
                "max_points": 20.0,
                "detail": (
                    f"Latest observation: {gw_latest_mbgl} m bgl on {gw_summary['latest_observation']['observation_date']} "
                    f"({gw_summary['days_since_latest']} days ago). Trend: {gw_summary['trend_direction']}."
                ),
            }
        )

    heuristic_score = round((weighted_points / available_weight) * 100.0, 1) if available_weight > 0 else 0.0
    risk_category = classify_risk(heuristic_score) if available_weight > 0 else "Moderate"

    # Data confidence
    if len(missing_data) == 0 and not weather_errors and not gw_summary.get("is_stale", True):
        data_confidence = "High"
    elif available_weight >= 55.0 and len(missing_data) <= 2:
        data_confidence = "Medium"
    else:
        data_confidence = "Low"

    # 6. Build day-by-day forecast trajectory
    forecast_series: List[Dict[str, Any]] = []
    running_storage = storage_avail if storage_avail is not None else 0.0
    avg_fcst_rain = (rainfall_forecast_mm / max(len(fcst_slice), 1)) if rainfall_forecast_mm is not None else 0.0

    for day_idx in range(1, forecast_days + 1):
        target_date = today + timedelta(days=day_idx)
        is_scenario_day = day_idx > actual_weather_days
        matching_fcst = next((r for r in fcst_slice if r.observation_date == target_date), None)

        if matching_fcst:
            day_rain = matching_fcst.rainfall_mm
            day_tmax = matching_fcst.temperature_max_c
            horizon_type = "Simulated Demo Forecast" if matching_fcst.is_simulated else "Open-Meteo Weather Forecast"
        elif is_scenario_day:
            day_rain = 0.0 if assume_dry_extended_scenario else round(avg_fcst_rain * 0.5, 2)
            day_tmax = avg_tmax
            horizon_type = "Assumption-Based Extended Scenario (NOT a Weather Forecast)"
        else:
            day_rain = 0.0
            day_tmax = avg_tmax
            horizon_type = "Weather Forecast Unavailable"

        # Conservative effective storage projection if storage & gap are known
        rain_harvest_liters = round(day_rain * 400.0, 1) if day_rain >= 2.0 else 0.0
        if storage_avail is not None and supply_demand_gap is not None:
            running_storage = max(0.0, running_storage + supply_demand_gap + rain_harvest_liters)
            if storage_cap:
                running_storage = min(storage_cap, running_storage)

        forecast_series.append(
            {
                "day": day_idx,
                "date": target_date.isoformat(),
                "rainfall_mm": day_rain,
                "temperature_max_c": day_tmax,
                "projected_storage_liters": round(running_storage, 1) if storage_avail is not None else None,
                "daily_gap_liters": supply_demand_gap,
                "horizon_type": horizon_type,
                "is_assumption_scenario": is_scenario_day,
            }
        )

    # 7. Honest ML eligibility check (never trains on fake/invented data)
    ml_status = {
        "eligible": False,
        "model_used": None,
        "reason": (
            "Random Forest / XGBoost is NOT activated because < 30 verified historical labelled water-shortage records "
            "exist for this village. AquaSentry refuses to train on invented data; using transparent water-balance heuristic."
        ),
    }
    if try_ml_if_eligible:
        # Check count of genuine historical observations across groundwater + rainfall
        non_sim_rain_count = (
            db.query(RainfallObservation)
            .filter(RainfallObservation.village_id == village.id, RainfallObservation.is_simulated.is_(False))
            .count()
        )
        non_sim_gw_count = (
            db.query(GroundwaterObservation)
            .filter(GroundwaterObservation.village_id == village.id, GroundwaterObservation.is_simulated.is_(False))
            .count()
        )
        if non_sim_rain_count >= 30 and non_sim_gw_count >= 12:
            ml_status = {
                "eligible": False,
                "model_used": None,
                "reason": (
                    f"Found {non_sim_rain_count} rainfall rows and {non_sim_gw_count} groundwater rows, "
                    "but labelled historical village shortage outcome labels are required before fitting supervised ML."
                ),
            }

    data_freshness = {
        "historical_rainfall_latest": hist_rows[-1].observation_date.isoformat() if hist_rows else None,
        "forecast_rainfall_end": fcst_slice[-1].observation_date.isoformat() if fcst_slice else None,
        "groundwater_latest": gw_summary["latest_observation"]["observation_date"] if gw_summary["latest_observation"] else None,
        "groundwater_days_old": gw_summary.get("days_since_latest"),
        "demand_supply_latest": latest_demand.observation_date.isoformat() if latest_demand else None,
        "storage_latest": latest_storage.observation_date.isoformat() if latest_storage else None,
    }

    horizon_note = (
        f"Days 1-{actual_weather_days} use actual weather forecast data; Days {actual_weather_days + 1}-{forecast_days} are an ASSUMPTION-BASED SCENARIO, not a weather forecast."
        if is_extended_scenario
        else f"{forecast_days}-day water-balance projection within Open-Meteo's {OPEN_METEO_FORECAST_MAX_DAYS}-day forecast horizon."
    )

    method_label = "Transparent Water-Balance & Heuristic Risk Baseline"

    prediction_row = Prediction(
        village_id=village.id,
        forecast_horizon_days=forecast_days,
        is_extended_scenario=is_extended_scenario,
        method_used=method_label,
        supply_demand_gap_liters_per_day=supply_demand_gap,
        storage_days_remaining=storage_days_remaining,
        rainfall_recent_mm=rainfall_recent_mm,
        rainfall_forecast_mm=rainfall_forecast_mm,
        rainfall_anomaly_pct=rainfall_anomaly_pct,
        groundwater_latest_mbgl=gw_latest_mbgl,
        groundwater_trend_mbgl_change=gw_delta_mbgl,
        risk_category=risk_category,
        heuristic_risk_score=heuristic_score,
        data_confidence=data_confidence,
        missing_data=missing_data,
        data_freshness=data_freshness,
        forecast_series=forecast_series,
        is_simulated=is_simulated_any,
        notes=horizon_note,
    )
    db.add(prediction_row)
    db.flush()

    top_action = (
        "Immediate supply augmentation, leak isolation, and demand rationing recommended."
        if risk_category in ("High", "Critical")
        else ("Monitor storage daily and schedule preventive leak/harvesting maintenance." if risk_category == "Moderate" else "Maintain routine monitoring and rainwater capture readiness.")
    )

    risk_row = RiskAssessment(
        village_id=village.id,
        prediction_id=prediction_row.id,
        risk_category=risk_category,
        heuristic_score=heuristic_score,
        score_methodology=HEURISTIC_SCORE_METHODOLOGY,
        contributing_factors=contributing_factors,
        data_confidence=data_confidence,
        missing_information=missing_data,
        forecast_period_label=horizon_note,
        recommended_action_summary=top_action,
        is_simulated=is_simulated_any,
    )
    db.add(risk_row)
    db.commit()
    db.refresh(prediction_row)

    return {
        "prediction_id": prediction_row.id,
        "village_id": village.id,
        "village_name": village.name,
        "prediction_date": prediction_row.prediction_date.isoformat(),
        "forecast_horizon_days": forecast_days,
        "actual_weather_forecast_days": actual_weather_days,
        "is_extended_scenario": is_extended_scenario,
        "horizon_note": horizon_note,
        "method_used": method_label,
        "score_disclaimer": "Heuristic Water-Stress Score (0-100), not a statistically validated probability.",
        "risk_category": risk_category,
        "heuristic_risk_score": heuristic_score,
        "data_confidence": data_confidence,
        "is_simulated": is_simulated_any,
        "simulated_warning": "SIMULATED DEMONSTRATION DATA – NOT A REAL OBSERVATION" if is_simulated_any else None,
        "water_balance": {
            "daily_demand_liters": demand_lpd,
            "daily_supply_liters": supply_lpd,
            "supply_demand_gap_liters_per_day": supply_demand_gap,
            "available_storage_liters": storage_avail,
            "total_capacity_liters": storage_cap,
            "storage_days_remaining": storage_days_remaining,
        },
        "climate_and_groundwater": {
            "rainfall_recent_14d_mm": rainfall_recent_mm,
            "rainfall_forecast_mm": rainfall_forecast_mm,
            "rainfall_anomaly_vs_ref_pct": rainfall_anomaly_pct,
            "avg_tmax_c": avg_tmax,
            "groundwater_latest_mbgl": gw_latest_mbgl,
            "groundwater_trend_mbgl_change": gw_delta_mbgl,
            "groundwater_trend_label": gw_summary.get("trend_direction"),
        },
        "contributing_factors": contributing_factors,
        "missing_data": missing_data,
        "weather_api_warnings": weather_errors,
        "data_freshness": data_freshness,
        "ml_status": ml_status,
        "forecast_series": forecast_series,
    }
