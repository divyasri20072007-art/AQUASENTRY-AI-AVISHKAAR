"""Honest live data synchronization service (never fakes success)."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any

import httpx
from sqlalchemy.orm import Session

from app.models.phase2_entities import (
    APDisasterEvent,
    APDistrict,
    APWeatherForecast,
    DatasetRegistry,
)


def _update_registry_sync(
    db: Session,
    dataset_id: str,
    status: str,
    records_delta: int = 0,
    latest_obs: str | None = None,
    error: str | None = None,
    next_hours: int = 12,
) -> None:
    row = db.query(DatasetRegistry).filter_by(dataset_id=dataset_id).first()
    if not row:
        return
    now = datetime.now(timezone.utc)
    row.sync_status = status
    if status == "SYNC_SUCCESS":
        row.last_sync_at = now
        row.next_sync_at = now + timedelta(hours=next_hours)
        row.error_details = None
        if records_delta > 0:
            row.records_imported = max(row.records_imported, records_delta)
        if latest_obs:
            row.observation_date = latest_obs
    else:
        row.error_details = (error or "Sync failed")[:500]
        row.next_sync_at = now + timedelta(hours=2)
    db.commit()


def sync_open_meteo_forecasts(db: Session, max_districts: int = 6) -> dict[str, Any]:
    """Fetch real 7-day forecast from Open-Meteo for AP district centroids."""
    districts = (
        db.query(APDistrict)
        .filter(APDistrict.centroid_lat.isnot(None), APDistrict.centroid_lon.isnot(None))
        .order_by(APDistrict.district_name.asc())
        .limit(max_districts)
        .all()
    )
    if not districts:
        msg = "No AP districts with centroids found in p2_ap_districts."
        _update_registry_sync(db, "26", "SYNC_FAILED", error=msg)
        return {"dataset_id": "26", "status": "FAILED", "synced_rows": 0, "error": msg}

    url = "https://api.open-meteo.com/v1/forecast"
    inserted_or_updated = 0
    errors: list[str] = []
    latest_date = None

    with httpx.Client(timeout=12.0) as client:
        for d in districts:
            try:
                r = client.get(
                    url,
                    params={
                        "latitude": d.centroid_lat,
                        "longitude": d.centroid_lon,
                        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,weather_code",
                        "timezone": "Asia/Kolkata",
                        "forecast_days": 7,
                    },
                )
                r.raise_for_status()
                daily = r.json().get("daily", {})
                dates = daily.get("time", [])
                issue = datetime.now(timezone.utc).strftime("%Y-%m-%d")
                for idx, ds in enumerate(dates):
                    vd = date.fromisoformat(ds)
                    latest_date = max(latest_date, ds) if latest_date else ds
                    existing = db.query(APWeatherForecast).filter_by(district=d.district_name, valid_date=vd).first()
                    vals = dict(
                        district_hq=d.district_name,
                        latitude=d.centroid_lat,
                        longitude=d.centroid_lon,
                        issue_date=issue,
                        tmax_c=daily.get("temperature_2m_max", [None] * len(dates))[idx],
                        tmin_c=daily.get("temperature_2m_min", [None] * len(dates))[idx],
                        precipitation_mm=daily.get("precipitation_sum", [None] * len(dates))[idx],
                        rain_prob_pct=daily.get("precipitation_probability_max", [None] * len(dates))[idx],
                        weather_code=daily.get("weather_code", [None] * len(dates))[idx],
                        source="Open-Meteo Live API",
                        synced_at=datetime.now(timezone.utc),
                    )
                    if existing:
                        for k, v in vals.items():
                            setattr(existing, k, v)
                    else:
                        db.add(APWeatherForecast(district=d.district_name, valid_date=vd, **vals))
                    inserted_or_updated += 1
                db.commit()
            except Exception as exc:
                errors.append(f"{d.district_name}: {type(exc).__name__}: {exc}")

    if inserted_or_updated > 0:
        status = "SYNC_SUCCESS" if not errors else "SYNC_PARTIAL"
        _update_registry_sync(
            db,
            "26",
            status,
            records_delta=db.query(APWeatherForecast).count(),
            latest_obs=latest_date,
            error="; ".join(errors) if errors else None,
        )
        return {
            "dataset_id": "26",
            "source_url": url,
            "status": status,
            "synced_rows": inserted_or_updated,
            "latest_observation_date": latest_date,
            "errors": errors,
        }

    err_text = "; ".join(errors) or "Zero rows synced from Open-Meteo."
    _update_registry_sync(db, "26", "SYNC_FAILED", error=err_text)
    return {
        "dataset_id": "26",
        "source_url": url,
        "status": "SYNC_FAILED",
        "synced_rows": 0,
        "error": err_text,
    }


def sync_gdacs_disasters(db: Session) -> dict[str, Any]:
    """Fetch real active/recent GDACS India disaster feed (open JSON API)."""
    url = "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH"
    try:
        with httpx.Client(timeout=15.0) as client:
            r = client.get(url, params={"eventlist": "FL;TC;DR", "country": "IND", "limit": 20})
            r.raise_for_status()
            features = r.json().get("features", [])
        inserted = 0
        latest = None
        for feat in features:
            props = feat.get("properties") or {}
            geom = feat.get("geometry") or {}
            eid = str(props.get("eventid") or "")
            if not eid:
                continue
            from_d = str(props.get("fromdate") or "")[:10] or None
            if from_d:
                latest = max(latest, from_d) if latest else from_d
            coords = geom.get("coordinates") or [None, None]
            existing = db.query(APDisasterEvent).filter_by(event_id=eid, source="GDACS").first()
            if existing:
                continue
            db.add(APDisasterEvent(
                event_id=eid,
                hazard_type=str(props.get("eventtype") or "Hazard"),
                event_name=str(props.get("name") or eid)[:240],
                start_date=from_d,
                end_date=str(props.get("todate") or "")[:10] or None,
                alert_level=str(props.get("alertlevel") or ""),
                severity_summary=str(props.get("description") or ""),
                longitude=coords[0] if len(coords) >= 2 else None,
                latitude=coords[1] if len(coords) >= 2 else None,
                ap_relevance="India (GDACS live check)",
                report_url=str((props.get("url") or {}).get("report") or "")[:500] or None,
                source="GDACS",
            ))
            inserted += 1
        db.commit()
        _update_registry_sync(
            db,
            "28",
            "SYNC_SUCCESS",
            records_delta=db.query(APDisasterEvent).count(),
            latest_obs=latest,
            next_hours=24,
        )
        return {
            "dataset_id": "28",
            "source_url": url,
            "status": "SYNC_SUCCESS",
            "fetched_features": len(features),
            "inserted_new": inserted,
            "latest_observation_date": latest,
        }
    except Exception as exc:
        err = f"{type(exc).__name__}: {exc}"
        _update_registry_sync(db, "28", "SYNC_FAILED", error=err)
        return {
            "dataset_id": "28",
            "source_url": url,
            "status": "SYNC_FAILED",
            "inserted_new": 0,
            "error": err,
        }
