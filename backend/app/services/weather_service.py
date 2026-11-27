"""Real weather & rainfall integration service using Open-Meteo and NASA POWER.

Rules enforced:
- Uses live API responses from Open-Meteo (forecast & historical archive) and NASA POWER.
- Never silently substitutes simulated data when an external API fails.
- Records source, observation dates, units, and fetch timestamps for provenance.
"""

from datetime import date, datetime, timedelta, timezone
import logging
from typing import Any, Dict, List, Optional

import httpx
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.entities import RainfallObservation, Village

logger = logging.getLogger(__name__)
settings = get_settings()

OPEN_METEO_FORECAST_MAX_DAYS = 16


class ExternalWeatherError(Exception):
    """Raised when an external weather provider fails or returns invalid data."""

    def __init__(self, provider: str, message: str, status_code: Optional[int] = None):
        self.provider = provider
        self.message = message
        self.status_code = status_code
        super().__init__(f"[{provider}] {message}")


def _upsert_rainfall_rows(
    db: Session,
    village_id: int,
    rows: List[Dict[str, Any]],
    record_type: str,
    data_source: str,
    provenance_type: str,
) -> int:
    inserted_or_updated = 0
    now = datetime.now(timezone.utc)
    for row in rows:
        obs_date = date.fromisoformat(row["date"])
        existing = (
            db.query(RainfallObservation)
            .filter(
                RainfallObservation.village_id == village_id,
                RainfallObservation.observation_date == obs_date,
                RainfallObservation.data_source == data_source,
                RainfallObservation.record_type == record_type,
            )
            .first()
        )
        if existing:
            existing.rainfall_mm = float(row["rainfall_mm"])
            existing.temperature_max_c = row.get("temperature_max_c")
            existing.temperature_min_c = row.get("temperature_min_c")
            existing.evapotranspiration_mm = row.get("evapotranspiration_mm")
            existing.humidity_pct = row.get("humidity_pct")
            existing.fetched_at = now
        else:
            db.add(
                RainfallObservation(
                    village_id=village_id,
                    observation_date=obs_date,
                    rainfall_mm=float(row["rainfall_mm"]),
                    temperature_max_c=row.get("temperature_max_c"),
                    temperature_min_c=row.get("temperature_min_c"),
                    evapotranspiration_mm=row.get("evapotranspiration_mm"),
                    humidity_pct=row.get("humidity_pct"),
                    unit="mm",
                    record_type=record_type,
                    data_source=data_source,
                    provenance_type=provenance_type,
                    is_simulated=False,
                    fetched_at=now,
                )
            )
        inserted_or_updated += 1
    db.commit()
    return inserted_or_updated


async def fetch_open_meteo_historical(
    db: Session,
    village: Village,
    start_date: date,
    end_date: date,
) -> Dict[str, Any]:
    """Fetch real historical daily weather from Open-Meteo Historical Weather API."""
    if start_date > end_date:
        raise ValueError("start_date must be <= end_date")

    # Open-Meteo archive lags by ~2-5 days for ERA5; clamp end_date to yesterday max if needed
    max_archive_date = date.today() - timedelta(days=2)
    effective_end = min(end_date, max_archive_date)
    if effective_end < start_date:
        effective_end = start_date

    params = {
        "latitude": village.location.latitude,
        "longitude": village.location.longitude,
        "start_date": start_date.isoformat(),
        "end_date": effective_end.isoformat(),
        "daily": "precipitation_sum,temperature_2m_max,temperature_2m_min,et0_fao_evapotranspiration",
        "timezone": "Asia/Kolkata",
    }
    if settings.open_meteo_api_key:
        params["apikey"] = settings.open_meteo_api_key

    try:
        async with httpx.AsyncClient(timeout=settings.external_api_timeout_seconds) as client:
            resp = await client.get(settings.open_meteo_archive_url, params=params)
            resp.raise_for_status()
            payload = resp.json()
    except httpx.HTTPError as exc:
        logger.warning("Open-Meteo historical fetch failed for village %s: %s", village.id, exc)
        raise ExternalWeatherError(
            "Open-Meteo Historical Archive",
            f"Unable to reach Open-Meteo archive API ({exc}). You may upload historical rainfall via CSV fallback instead of substituting fake data.",
        ) from exc

    daily = payload.get("daily") or {}
    dates = daily.get("time") or []
    precip = daily.get("precipitation_sum") or []
    tmax = daily.get("temperature_2m_max") or []
    tmin = daily.get("temperature_2m_min") or []
    et0 = daily.get("et0_fao_evapotranspiration") or []

    rows: List[Dict[str, Any]] = []
    for idx, dt_str in enumerate(dates):
        rain_val = precip[idx] if idx < len(precip) and precip[idx] is not None else None
        if rain_val is None:
            continue
        rows.append(
            {
                "date": dt_str,
                "rainfall_mm": round(float(rain_val), 2),
                "temperature_max_c": tmax[idx] if idx < len(tmax) else None,
                "temperature_min_c": tmin[idx] if idx < len(tmin) else None,
                "evapotranspiration_mm": et0[idx] if idx < len(et0) else None,
            }
        )

    source_label = "Open-Meteo Historical Archive (ERA5 / IFS)"
    _upsert_rainfall_rows(
        db=db,
        village_id=village.id,
        rows=rows,
        record_type="historical",
        data_source=source_label,
        provenance_type="weather_api_estimate",
    )

    total_rain = round(sum(r["rainfall_mm"] for r in rows), 2)
    return {
        "provider": source_label,
        "provider_url": "https://open-meteo.com/en/docs/historical-weather-api",
        "provenance_type": "weather_api_estimate",
        "is_simulated": False,
        "village_id": village.id,
        "village_name": village.name,
        "latitude": village.location.latitude,
        "longitude": village.location.longitude,
        "requested_start": start_date.isoformat(),
        "requested_end": end_date.isoformat(),
        "actual_end": effective_end.isoformat(),
        "unit": "mm",
        "record_count": len(rows),
        "total_rainfall_mm": total_rain,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "records": rows,
        "note": "Historical gridded weather reanalysis estimate from Open-Meteo archive (not an on-site rain gauge).",
    }


async def fetch_open_meteo_forecast(
    db: Session,
    village: Village,
    days: int = 7,
) -> Dict[str, Any]:
    """Fetch real weather forecast from Open-Meteo respecting its 16-day maximum horizon."""
    clamped_days = min(max(days, 1), OPEN_METEO_FORECAST_MAX_DAYS)
    params = {
        "latitude": village.location.latitude,
        "longitude": village.location.longitude,
        "daily": "precipitation_sum,precipitation_probability_max,temperature_2m_max,temperature_2m_min,et0_fao_evapotranspiration",
        "forecast_days": clamped_days,
        "timezone": "Asia/Kolkata",
    }
    if settings.open_meteo_api_key:
        params["apikey"] = settings.open_meteo_api_key

    try:
        async with httpx.AsyncClient(timeout=settings.external_api_timeout_seconds) as client:
            resp = await client.get(settings.open_meteo_forecast_url, params=params)
            resp.raise_for_status()
            payload = resp.json()
    except httpx.HTTPError as exc:
        logger.warning("Open-Meteo forecast fetch failed for village %s: %s", village.id, exc)
        raise ExternalWeatherError(
            "Open-Meteo Forecast",
            f"Unable to reach Open-Meteo forecast API ({exc}). Prediction will not invent weather forecasts.",
        ) from exc

    daily = payload.get("daily") or {}
    dates = daily.get("time") or []
    precip = daily.get("precipitation_sum") or []
    prob = daily.get("precipitation_probability_max") or []
    tmax = daily.get("temperature_2m_max") or []
    tmin = daily.get("temperature_2m_min") or []
    et0 = daily.get("et0_fao_evapotranspiration") or []

    rows: List[Dict[str, Any]] = []
    for idx, dt_str in enumerate(dates):
        rain_val = precip[idx] if idx < len(precip) and precip[idx] is not None else 0.0
        rows.append(
            {
                "date": dt_str,
                "rainfall_mm": round(float(rain_val), 2),
                "precipitation_probability_pct": prob[idx] if idx < len(prob) else None,
                "temperature_max_c": tmax[idx] if idx < len(tmax) else None,
                "temperature_min_c": tmin[idx] if idx < len(tmin) else None,
                "evapotranspiration_mm": et0[idx] if idx < len(et0) else None,
            }
        )

    source_label = "Open-Meteo Forecast API"
    _upsert_rainfall_rows(
        db=db,
        village_id=village.id,
        rows=rows,
        record_type="forecast",
        data_source=source_label,
        provenance_type="weather_api_forecast",
    )

    total_forecast_rain = round(sum(r["rainfall_mm"] for r in rows), 2)
    return {
        "provider": source_label,
        "provider_url": "https://open-meteo.com/en/docs",
        "provenance_type": "weather_api_forecast",
        "is_simulated": False,
        "village_id": village.id,
        "village_name": village.name,
        "latitude": village.location.latitude,
        "longitude": village.location.longitude,
        "forecast_days": len(rows),
        "max_supported_forecast_days": OPEN_METEO_FORECAST_MAX_DAYS,
        "unit": "mm",
        "total_forecast_rainfall_mm": total_forecast_rain,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "records": rows,
        "note": f"Forecast horizon is {len(rows)} days (Open-Meteo maximum weather forecast horizon is {OPEN_METEO_FORECAST_MAX_DAYS} days).",
    }


async def fetch_nasa_power_daily(
    village: Village,
    start_date: date,
    end_date: date,
) -> Dict[str, Any]:
    """Optional secondary satellite-derived weather source from NASA POWER."""
    # NASA POWER uses YYYYMMDD and typically lags by several days
    max_date = date.today() - timedelta(days=5)
    effective_end = min(end_date, max_date)
    if effective_end < start_date:
        effective_end = start_date

    params = {
        "parameters": "PRECTOTCORR,T2M_MAX,T2M_MIN,RH2M",
        "community": "AG",
        "longitude": village.location.longitude,
        "latitude": village.location.latitude,
        "start": start_date.strftime("%Y%m%d"),
        "end": effective_end.strftime("%Y%m%d"),
        "format": "JSON",
    }
    try:
        async with httpx.AsyncClient(timeout=settings.external_api_timeout_seconds) as client:
            resp = await client.get(settings.nasa_power_api_url, params=params)
            resp.raise_for_status()
            payload = resp.json()
    except httpx.HTTPError as exc:
        logger.warning("NASA POWER fetch failed for village %s: %s", village.id, exc)
        raise ExternalWeatherError(
            "NASA POWER",
            f"Unable to reach NASA POWER API ({exc}).",
        ) from exc

    param_data = (payload.get("properties") or {}).get("parameter") or {}
    rain_map = param_data.get("PRECTOTCORR") or {}
    tmax_map = param_data.get("T2M_MAX") or {}
    tmin_map = param_data.get("T2M_MIN") or {}
    rh_map = param_data.get("RH2M") or {}

    rows = []
    for yyyymmdd, val in sorted(rain_map.items()):
        if val is None or val <= -900:
            continue
        iso = f"{yyyymmdd[:4]}-{yyyymmdd[4:6]}-{yyyymmdd[6:8]}"
        rows.append(
            {
                "date": iso,
                "rainfall_mm": round(float(val), 2),
                "temperature_max_c": tmax_map.get(yyyymmdd) if (tmax_map.get(yyyymmdd) or -999) > -900 else None,
                "temperature_min_c": tmin_map.get(yyyymmdd) if (tmin_map.get(yyyymmdd) or -999) > -900 else None,
                "humidity_pct": rh_map.get(yyyymmdd) if (rh_map.get(yyyymmdd) or -999) > -900 else None,
            }
        )

    return {
        "provider": "NASA POWER (AG Community PRECTOTCORR)",
        "provider_url": "https://power.larc.nasa.gov/",
        "provenance_type": "weather_api_estimate",
        "is_simulated": False,
        "village_id": village.id,
        "unit": "mm",
        "record_count": len(rows),
        "records": rows,
    }


def get_stored_rainfall(
    db: Session,
    village_id: int,
    record_type: Optional[str] = None,
    include_simulated: bool = True,
) -> List[RainfallObservation]:
    q = db.query(RainfallObservation).filter(RainfallObservation.village_id == village_id)
    if record_type:
        q = q.filter(RainfallObservation.record_type == record_type)
    if not include_simulated:
        q = q.filter(RainfallObservation.is_simulated.is_(False))
    return q.order_by(RainfallObservation.observation_date.asc()).all()
