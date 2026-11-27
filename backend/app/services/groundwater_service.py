"""Groundwater monitoring & CSV import service.

Honesty & provenance rules:
- Observations are stored in metres below ground level (m bgl) with well_id, observation_date, and data_source.
- Never assumes the latest observation equals today's level: explicitly reports observation age (days_since_observation).
- Never replaces missing groundwater observations with weather data or invented values.
- Validates units, dates, missing values, and duplicate records during CSV import.
"""

from datetime import date, datetime, timezone
import io
from typing import Any, Dict, List, Optional, Tuple

import pandas as pd
from sqlalchemy.orm import Session

from app.models.entities import (
    DataImportHistory,
    GroundwaterObservation,
    RainfallObservation,
    Village,
    WaterDemand,
    WaterSupply,
)


def compute_groundwater_summary(
    db: Session,
    village: Village,
    include_simulated: bool = True,
) -> Dict[str, Any]:
    """Return all observations, trend metrics, freshness, and missing-data status."""
    query = db.query(GroundwaterObservation).filter(GroundwaterObservation.village_id == village.id)
    if not include_simulated:
        query = query.filter(GroundwaterObservation.is_simulated.is_(False))

    observations = query.order_by(GroundwaterObservation.observation_date.asc()).all()
    if not observations:
        return {
            "village_id": village.id,
            "village_name": village.name,
            "status": "NO_VERIFIED_OBSERVATION",
            "message": (
                f"No verified groundwater observation is available for {village.name}. "
                "Please enter a manual measurement (m bgl) or import a CGWB / India-WRIS / NWDP CSV file. "
                "AquaSentry will not substitute rainfall or invented groundwater values."
            ),
            "official_portals": [
                {"name": "Central Ground Water Board (CGWB)", "url": "https://cgwb.gov.in/"},
                {"name": "India-WRIS", "url": "https://indiawris.gov.in/"},
                {"name": "National Water Data Portal (NWDP)", "url": "https://nwdp.nwic.gov.in/"},
            ],
            "observation_count": 0,
            "latest_observation": None,
            "days_since_latest": None,
            "is_stale": True,
            "trend_direction": "Insufficient data",
            "level_change_mbgl": None,
            "contains_simulated_data": False,
            "observations": [],
        }

    latest = observations[-1]
    days_old = (date.today() - latest.observation_date).days
    is_stale = days_old > 30

    contains_simulated = any(o.is_simulated for o in observations)
    has_official = any(o.provenance_type == "official_observation" for o in observations)

    # Trend across same well if available, else chronological earliest vs latest
    same_well_obs = [o for o in observations if o.well_id == latest.well_id]
    trend_series = same_well_obs if len(same_well_obs) >= 2 else observations

    trend_direction = "Insufficient historical points for trend"
    level_change: Optional[float] = None
    if len(trend_series) >= 2:
        prev = trend_series[-2]
        # Higher m bgl means deeper water table (declining groundwater)
        delta = round(latest.water_level_mbgl - prev.water_level_mbgl, 3)
        level_change = delta
        if delta > 0.25:
            trend_direction = "Declining (water table deeper in m bgl)"
        elif delta < -0.25:
            trend_direction = "Recovering (water table shallower in m bgl)"
        else:
            trend_direction = "Stable"

    freshness_note = (
        f"Latest groundwater reading was recorded on {latest.observation_date.isoformat()} "
        f"({days_old} day(s) ago). Note: This is NOT assumed to be today's real-time water level."
    )

    return {
        "village_id": village.id,
        "village_name": village.name,
        "status": "AVAILABLE",
        "message": freshness_note,
        "official_portals": [
            {"name": "Central Ground Water Board (CGWB)", "url": "https://cgwb.gov.in/"},
            {"name": "India-WRIS", "url": "https://indiawris.gov.in/"},
            {"name": "National Water Data Portal (NWDP)", "url": "https://nwdp.nwic.gov.in/"},
        ],
        "observation_count": len(observations),
        "latest_observation": {
            "id": latest.id,
            "well_id": latest.well_id,
            "water_level_mbgl": latest.water_level_mbgl,
            "unit": latest.unit,
            "observation_date": latest.observation_date.isoformat(),
            "data_source": latest.data_source,
            "provenance_type": latest.provenance_type,
            "is_simulated": latest.is_simulated,
        },
        "days_since_latest": days_old,
        "is_stale": is_stale,
        "has_official_observation": has_official,
        "contains_simulated_data": contains_simulated,
        "simulated_warning": (
            "SIMULATED DEMONSTRATION DATA – NOT A REAL OBSERVATION" if contains_simulated else None
        ),
        "trend_direction": trend_direction,
        "level_change_mbgl": level_change,
        "observations": [
            {
                "id": o.id,
                "well_id": o.well_id,
                "water_level_mbgl": o.water_level_mbgl,
                "unit": o.unit,
                "observation_date": o.observation_date.isoformat(),
                "data_source": o.data_source,
                "provenance_type": o.provenance_type,
                "is_simulated": o.is_simulated,
                "notes": o.notes,
            }
            for o in observations
        ],
    }


def add_manual_groundwater_measurement(
    db: Session,
    village_id: int,
    well_id: str,
    water_level_mbgl: float,
    observation_date: date,
    data_source: str,
    provenance_type: str,
    is_simulated: bool,
    notes: Optional[str] = None,
) -> GroundwaterObservation:
    """Insert a manual groundwater measurement after checking duplicates."""
    existing = (
        db.query(GroundwaterObservation)
        .filter(
            GroundwaterObservation.village_id == village_id,
            GroundwaterObservation.well_id == well_id.strip(),
            GroundwaterObservation.observation_date == observation_date,
            GroundwaterObservation.data_source == data_source.strip(),
        )
        .first()
    )
    if existing:
        raise ValueError(
            f"Duplicate observation already exists for well '{well_id}' on {observation_date.isoformat()} from source '{data_source}'."
        )

    obs = GroundwaterObservation(
        village_id=village_id,
        well_id=well_id.strip(),
        water_level_mbgl=round(float(water_level_mbgl), 3),
        unit="m bgl",
        observation_date=observation_date,
        data_source=data_source.strip(),
        provenance_type="simulated_demo" if is_simulated else provenance_type,
        is_simulated=is_simulated,
        notes=notes,
    )
    db.add(obs)
    db.commit()
    db.refresh(obs)
    return obs


def _parse_date_strict(raw: Any) -> Tuple[Optional[date], Optional[str]]:
    if pd.isna(raw):
        return None, "Missing date"
    text = str(raw).strip()
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%Y/%m/%d"):
        try:
            dt = datetime.strptime(text, fmt).date()
            if dt > date.today():
                return None, f"Future date not allowed: {text}"
            if dt.year < 1950:
                return None, f"Unrealistic historical year: {text}"
            return dt, None
        except ValueError:
            continue
    return None, f"Unrecognized date format '{text}' (expected YYYY-MM-DD or DD-MM-YYYY)"


def import_csv_dataset(
    db: Session,
    village: Village,
    dataset_type: str,
    filename: str,
    file_bytes: bytes,
    data_source: str,
    provenance_type: str,
    is_simulated: bool = False,
) -> Dict[str, Any]:
    """Validate and import CSV data for groundwater, rainfall, or demand_supply."""
    try:
        df = pd.read_csv(io.BytesIO(file_bytes))
    except Exception as exc:
        raise ValueError(f"Could not parse CSV file: {exc}") from exc

    if df.empty:
        raise ValueError("Uploaded CSV file contains no data rows.")

    df.columns = [str(c).strip().lower() for c in df.columns]
    rows_total = len(df)
    rows_inserted = 0
    rows_skipped_duplicate = 0
    rows_rejected = 0
    errors: List[str] = []

    if dataset_type == "groundwater":
        required_cols = {"observation_date", "well_id", "water_level_mbgl"}
        missing_cols = required_cols - set(df.columns)
        if missing_cols:
            raise ValueError(f"Missing required columns for groundwater CSV: {sorted(missing_cols)}")

        seen_gw: set = set()
        for idx, row in df.iterrows():
            row_num = int(idx) + 2
            obs_date, date_err = _parse_date_strict(row.get("observation_date"))
            if date_err or obs_date is None:
                rows_rejected += 1
                errors.append(f"Row {row_num}: {date_err}")
                continue

            well_id = str(row.get("well_id", "")).strip()
            if not well_id or well_id.lower() == "nan":
                rows_rejected += 1
                errors.append(f"Row {row_num}: Missing well_id")
                continue

            unit = str(row.get("unit", "m bgl")).strip().lower() if "unit" in df.columns and not pd.isna(row.get("unit")) else "m bgl"
            if unit not in {"m bgl", "mbgl", "m_bgl", "meters", "metres"}:
                rows_rejected += 1
                errors.append(f"Row {row_num}: Unsupported unit '{unit}' (expected 'm bgl')")
                continue

            try:
                level = float(row.get("water_level_mbgl"))
            except (TypeError, ValueError):
                rows_rejected += 1
                errors.append(f"Row {row_num}: Invalid numeric water_level_mbgl")
                continue

            if pd.isna(level) or level < 0 or level > 300:
                rows_rejected += 1
                errors.append(f"Row {row_num}: water_level_mbgl must be between 0 and 300")
                continue

            row_source = (
                str(row.get("data_source")).strip()
                if "data_source" in df.columns and not pd.isna(row.get("data_source")) and str(row.get("data_source")).strip()
                else data_source
            )

            gw_key = (village.id, well_id, obs_date, row_source)
            if gw_key in seen_gw:
                rows_skipped_duplicate += 1
                continue

            dup = (
                db.query(GroundwaterObservation)
                .filter(
                    GroundwaterObservation.village_id == village.id,
                    GroundwaterObservation.well_id == well_id,
                    GroundwaterObservation.observation_date == obs_date,
                    GroundwaterObservation.data_source == row_source,
                )
                .first()
            )
            if dup:
                rows_skipped_duplicate += 1
                seen_gw.add(gw_key)
                continue

            seen_gw.add(gw_key)

            db.add(
                GroundwaterObservation(
                    village_id=village.id,
                    well_id=well_id,
                    water_level_mbgl=round(level, 3),
                    unit="m bgl",
                    observation_date=obs_date,
                    data_source=row_source,
                    provenance_type="simulated_demo" if is_simulated else provenance_type,
                    is_simulated=is_simulated,
                    notes=str(row.get("notes")) if "notes" in df.columns and not pd.isna(row.get("notes")) else None,
                )
            )
            rows_inserted += 1

    elif dataset_type == "rainfall":
        required_cols = {"observation_date", "rainfall_mm"}
        missing_cols = required_cols - set(df.columns)
        if missing_cols:
            raise ValueError(f"Missing required columns for rainfall CSV: {sorted(missing_cols)}")

        seen_rain: set = set()
        for idx, row in df.iterrows():
            row_num = int(idx) + 2
            obs_date, date_err = _parse_date_strict(row.get("observation_date"))
            if date_err or obs_date is None:
                rows_rejected += 1
                errors.append(f"Row {row_num}: {date_err}")
                continue

            try:
                rain = float(row.get("rainfall_mm"))
            except (TypeError, ValueError):
                rows_rejected += 1
                errors.append(f"Row {row_num}: Invalid numeric rainfall_mm")
                continue

            if pd.isna(rain) or rain < 0 or rain > 1500:
                rows_rejected += 1
                errors.append(f"Row {row_num}: rainfall_mm out of valid bounds (0..1500)")
                continue

            tmax = None
            if "temperature_max_c" in df.columns and not pd.isna(row.get("temperature_max_c")):
                try:
                    tmax = float(row.get("temperature_max_c"))
                except (TypeError, ValueError):
                    tmax = None

            rain_key = (village.id, obs_date, data_source)
            if rain_key in seen_rain:
                rows_skipped_duplicate += 1
                continue

            dup = (
                db.query(RainfallObservation)
                .filter(
                    RainfallObservation.village_id == village.id,
                    RainfallObservation.observation_date == obs_date,
                    RainfallObservation.data_source == data_source,
                    RainfallObservation.record_type == "historical",
                )
                .first()
            )
            if dup:
                rows_skipped_duplicate += 1
                seen_rain.add(rain_key)
                continue

            seen_rain.add(rain_key)
            db.add(
                RainfallObservation(
                    village_id=village.id,
                    observation_date=obs_date,
                    rainfall_mm=round(rain, 2),
                    temperature_max_c=tmax,
                    unit="mm",
                    record_type="simulated_demo" if is_simulated else "historical",
                    data_source=data_source,
                    provenance_type="simulated_demo" if is_simulated else provenance_type,
                    is_simulated=is_simulated,
                    fetched_at=datetime.now(timezone.utc),
                )
            )
            rows_inserted += 1

    elif dataset_type == "demand_supply":
        required_cols = {"observation_date", "daily_demand_liters", "daily_supply_liters"}
        missing_cols = required_cols - set(df.columns)
        if missing_cols:
            raise ValueError(f"Missing required columns for demand_supply CSV: {sorted(missing_cols)}")

        seen_ds: set = set()
        for idx, row in df.iterrows():
            row_num = int(idx) + 2
            obs_date, date_err = _parse_date_strict(row.get("observation_date"))
            if date_err or obs_date is None:
                rows_rejected += 1
                errors.append(f"Row {row_num}: {date_err}")
                continue
            try:
                demand = float(row.get("daily_demand_liters"))
                supply = float(row.get("daily_supply_liters"))
            except (TypeError, ValueError):
                rows_rejected += 1
                errors.append(f"Row {row_num}: Invalid demand or supply value")
                continue

            if demand <= 0 or supply < 0:
                rows_rejected += 1
                errors.append(f"Row {row_num}: Demand must be > 0 and supply >= 0")
                continue

            ds_key = (village.id, obs_date, data_source)
            if ds_key in seen_ds:
                rows_skipped_duplicate += 1
                continue

            existing_d = (
                db.query(WaterDemand)
                .filter(WaterDemand.village_id == village.id, WaterDemand.observation_date == obs_date, WaterDemand.data_source == data_source)
                .first()
            )
            if existing_d:
                rows_skipped_duplicate += 1
                seen_ds.add(ds_key)
                continue

            seen_ds.add(ds_key)

            db.add(
                WaterDemand(
                    village_id=village.id,
                    observation_date=obs_date,
                    daily_demand_liters=demand,
                    data_source=data_source,
                    provenance_type="simulated_demo" if is_simulated else provenance_type,
                    is_simulated=is_simulated,
                )
            )
            db.add(
                WaterSupply(
                    village_id=village.id,
                    observation_date=obs_date,
                    daily_supply_liters=supply,
                    data_source=data_source,
                    provenance_type="simulated_demo" if is_simulated else provenance_type,
                    is_simulated=is_simulated,
                )
            )
            rows_inserted += 1
    else:
        raise ValueError("dataset_type must be 'groundwater', 'rainfall', or 'demand_supply'")

    history = DataImportHistory(
        village_id=village.id,
        dataset_type=dataset_type,
        filename=filename,
        data_source=data_source,
        provenance_type="simulated_demo" if is_simulated else provenance_type,
        rows_total=rows_total,
        rows_inserted=rows_inserted,
        rows_skipped_duplicate=rows_skipped_duplicate,
        rows_rejected=rows_rejected,
        validation_errors=errors[:25],
    )
    db.add(history)
    db.commit()
    db.refresh(history)

    return {
        "import_id": history.id,
        "village_id": village.id,
        "dataset_type": dataset_type,
        "filename": filename,
        "data_source": data_source,
        "provenance_type": history.provenance_type,
        "is_simulated": is_simulated,
        "rows_total": rows_total,
        "rows_inserted": rows_inserted,
        "rows_skipped_duplicate": rows_skipped_duplicate,
        "rows_rejected": rows_rejected,
        "validation_errors": errors[:25],
    }
