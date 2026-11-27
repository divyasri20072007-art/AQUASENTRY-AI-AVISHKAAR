"""FastAPI routes for AquaSentry AI."""

import io
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
import numpy as np
import pandas as pd
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session, joinedload

from app.config import get_settings
from app.database.session import get_db
from app.explainability.engine import build_unified_intelligence
from app.interventions.optimizer import STANDARD_INTERVENTION_CATALOG, optimize_interventions
from app.models.entities import (
    AquaLocateAnalysis,
    AquaLocateObservation,
    DataImportHistory,
    DataSource,
    GroundwaterObservation,
    ImageAnalysisResult,
    Location,
    Prediction,
    RainfallObservation,
    RecommendedIntervention,
    RiskAssessment,
    StorageInfo,
    UploadedImage,
    Village,
    WaterDemand,
    WaterResource,
    WaterSupply,
)
from app.prediction.engine import HEURISTIC_SCORE_METHODOLOGY, run_water_shortage_prediction
from app.schemas.api_schemas import (
    AquaLocateObservationCreate,
    AquaLocateObservationOut,
    DemoScenarioRequest,
    GroundwaterMeasurementCreate,
    GroundwaterMeasurementOut,
    InterventionOptimizeRequest,
    PredictionRunRequest,
    VillageCreate,
    VillageOut,
    VisionCompareRequest,
    WaterProfileUpdate,
    WaterResourceCreate,
    WaterResourceOut,
)
from app.services.aqualocate_service import (
    GWP_COLOR_PALETTE,
    compute_groundwater_potential_spatial_analysis,
    extract_exif_gps,
)
from app.services.groundwater_service import (
    add_manual_groundwater_measurement,
    compute_groundwater_summary,
    import_csv_dataset,
)
from app.services.seed_service import load_demo_scenario
from app.services.weather_service import (
    ExternalWeatherError,
    fetch_nasa_power_daily,
    fetch_open_meteo_forecast,
    fetch_open_meteo_historical,
    get_stored_rainfall,
)
from app.vision.analyzer import (
    ImageValidationError,
    analyze_water_image,
    compare_vision_analyses,
)

settings = get_settings()
router = APIRouter(prefix="/api", tags=["AquaSentry API"])


def _get_village_or_404(db: Session, village_id: int) -> Village:
    village = (
        db.query(Village)
        .options(joinedload(Village.location), joinedload(Village.water_resources))
        .filter(Village.id == village_id)
        .first()
    )
    if not village:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Village {village_id} not found.")
    return village


@router.get("/health")
def health_check(db: Session = Depends(get_db)) -> Dict[str, Any]:
    """Service health and database connectivity check."""
    village_count = db.query(Village).count()
    return {
        "status": "ok",
        "service": settings.app_name,
        "environment": settings.app_env,
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "villages_registered": village_count,
    }


@router.get("/villages", response_model=List[VillageOut])
def list_villages(db: Session = Depends(get_db)):
    """List all registered villages and verified locations."""
    return (
        db.query(Village)
        .options(joinedload(Village.location), joinedload(Village.water_resources))
        .order_by(Village.is_demo_scenario.asc(), Village.id.asc())
        .all()
    )


@router.post("/villages", response_model=VillageOut, status_code=status.HTTP_201_CREATED)
def create_village(payload: VillageCreate, db: Session = Depends(get_db)):
    """Register a new village with explicit coordinate provenance."""
    loc = Location(
        state=payload.state.strip(),
        district=payload.district.strip(),
        mandal=payload.mandal.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        coordinate_source=payload.coordinate_source.strip(),
        coordinate_verified=payload.coordinate_verified,
        lgd_code=payload.lgd_code,
    )
    db.add(loc)
    db.flush()

    village = Village(
        name=payload.name.strip(),
        location_id=loc.id,
        population=payload.population,
        households=payload.households,
        primary_water_source=payload.primary_water_source,
        notes=payload.notes,
        is_demo_scenario=False,
    )
    db.add(village)
    db.commit()
    return _get_village_or_404(db, village.id)


@router.post("/villages/{village_id}/resources", response_model=WaterResourceOut, status_code=status.HTTP_201_CREATED)
def add_water_resource(village_id: int, payload: WaterResourceCreate, db: Session = Depends(get_db)):
    """Add a water resource (tank, open well, pond, reservoir) to a village."""
    _get_village_or_404(db, village_id)
    res = WaterResource(
        village_id=village_id,
        name=payload.name.strip(),
        resource_type=payload.resource_type,
        well_identifier=payload.well_identifier,
        capacity_liters=payload.capacity_liters,
        height_meters=payload.height_meters,
        diameter_meters=payload.diameter_meters,
        is_calibrated=payload.is_calibrated,
        provenance="user_entered",
    )
    db.add(res)
    db.commit()
    db.refresh(res)
    return res


@router.post("/villages/{village_id}/water-profile")
def update_water_profile(village_id: int, payload: WaterProfileUpdate, db: Session = Depends(get_db)):
    """Record village-level daily water demand, supply, and available storage."""
    _get_village_or_404(db, village_id)
    provenance = "simulated_demo" if payload.is_simulated else "user_entered"
    db.add(
        WaterDemand(
            village_id=village_id,
            observation_date=payload.observation_date,
            daily_demand_liters=payload.daily_demand_liters,
            data_source=payload.data_source,
            provenance_type=provenance,
            is_simulated=payload.is_simulated,
        )
    )
    db.add(
        WaterSupply(
            village_id=village_id,
            observation_date=payload.observation_date,
            daily_supply_liters=payload.daily_supply_liters,
            data_source=payload.data_source,
            provenance_type=provenance,
            is_simulated=payload.is_simulated,
        )
    )
    if payload.available_storage_liters is not None:
        cap = payload.total_capacity_liters or max(payload.available_storage_liters, 1.0)
        db.add(
            StorageInfo(
                village_id=village_id,
                observation_date=payload.observation_date,
                total_capacity_liters=cap,
                available_storage_liters=payload.available_storage_liters,
                data_source=payload.data_source,
                provenance_type=provenance,
                is_simulated=payload.is_simulated,
            )
        )
    db.commit()
    return {
        "status": "saved",
        "village_id": village_id,
        "observation_date": payload.observation_date.isoformat(),
        "daily_demand_liters": payload.daily_demand_liters,
        "daily_supply_liters": payload.daily_supply_liters,
        "supply_demand_gap_liters_per_day": round(payload.daily_supply_liters - payload.daily_demand_liters, 1),
        "available_storage_liters": payload.available_storage_liters,
        "provenance_type": provenance,
    }


@router.get("/weather/historical")
async def get_historical_weather(
    village_id: int = Query(..., gt=0),
    days: int = Query(30, ge=7, le=180),
    include_cached_on_error: bool = Query(False),
    db: Session = Depends(get_db),
):
    """Fetch historical daily rainfall & weather from Open-Meteo Historical Archive."""
    village = _get_village_or_404(db, village_id)
    if village.is_demo_scenario:
        rows = get_stored_rainfall(db, village_id, record_type="simulated_demo")
        hist = [r for r in rows if r.observation_date <= date.today()]
        return {
            "provider": "SIMULATED DEMONSTRATION DATA – NOT A REAL OBSERVATION",
            "provenance_type": "simulated_demo",
            "is_simulated": True,
            "village_id": village.id,
            "village_name": village.name,
            "unit": "mm",
            "record_count": len(hist),
            "total_rainfall_mm": round(sum(r.rainfall_mm for r in hist), 2),
            "records": [
                {
                    "date": r.observation_date.isoformat(),
                    "rainfall_mm": r.rainfall_mm,
                    "temperature_max_c": r.temperature_max_c,
                    "temperature_min_c": r.temperature_min_c,
                    "evapotranspiration_mm": r.evapotranspiration_mm,
                }
                for r in hist
            ],
        }

    end_dt = date.today() - timedelta(days=2)
    start_dt = end_dt - timedelta(days=days - 1)
    try:
        return await fetch_open_meteo_historical(db, village, start_dt, end_dt)
    except ExternalWeatherError as exc:
        if include_cached_on_error:
            cached = get_stored_rainfall(db, village_id, record_type="historical", include_simulated=False)
            if cached:
                return {
                    "provider": cached[-1].data_source + " (Cached DB Fallback)",
                    "provenance_type": cached[-1].provenance_type,
                    "is_simulated": False,
                    "api_warning": exc.message,
                    "village_id": village.id,
                    "village_name": village.name,
                    "unit": "mm",
                    "record_count": len(cached),
                    "total_rainfall_mm": round(sum(r.rainfall_mm for r in cached), 2),
                    "records": [
                        {
                            "date": r.observation_date.isoformat(),
                            "rainfall_mm": r.rainfall_mm,
                            "temperature_max_c": r.temperature_max_c,
                            "temperature_min_c": r.temperature_min_c,
                            "evapotranspiration_mm": r.evapotranspiration_mm,
                        }
                        for r in cached
                    ],
                }
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=exc.message)


@router.get("/weather/forecast")
async def get_forecast_weather(
    village_id: int = Query(..., gt=0),
    days: int = Query(7, ge=1, le=16),
    include_cached_on_error: bool = Query(False),
    db: Session = Depends(get_db),
):
    """Fetch live weather forecast from Open-Meteo (max 16 days)."""
    village = _get_village_or_404(db, village_id)
    if village.is_demo_scenario:
        rows = get_stored_rainfall(db, village_id, record_type="simulated_demo")
        fcst = [r for r in rows if r.observation_date > date.today()]
        return {
            "provider": "SIMULATED DEMONSTRATION DATA – NOT A REAL OBSERVATION",
            "provenance_type": "simulated_demo",
            "is_simulated": True,
            "village_id": village.id,
            "village_name": village.name,
            "forecast_days": len(fcst),
            "max_supported_forecast_days": 16,
            "unit": "mm",
            "total_forecast_rainfall_mm": round(sum(r.rainfall_mm for r in fcst), 2),
            "records": [
                {
                    "date": r.observation_date.isoformat(),
                    "rainfall_mm": r.rainfall_mm,
                    "temperature_max_c": r.temperature_max_c,
                    "temperature_min_c": r.temperature_min_c,
                    "evapotranspiration_mm": r.evapotranspiration_mm,
                }
                for r in fcst
            ],
        }

    try:
        return await fetch_open_meteo_forecast(db, village, days=days)
    except ExternalWeatherError as exc:
        if include_cached_on_error:
            cached = [
                r
                for r in get_stored_rainfall(db, village_id, record_type="forecast", include_simulated=False)
                if r.observation_date >= date.today()
            ]
            if cached:
                return {
                    "provider": cached[-1].data_source + " (Cached DB Fallback)",
                    "provenance_type": cached[-1].provenance_type,
                    "is_simulated": False,
                    "api_warning": exc.message,
                    "village_id": village.id,
                    "village_name": village.name,
                    "forecast_days": len(cached),
                    "max_supported_forecast_days": 16,
                    "unit": "mm",
                    "total_forecast_rainfall_mm": round(sum(r.rainfall_mm for r in cached), 2),
                    "records": [
                        {
                            "date": r.observation_date.isoformat(),
                            "rainfall_mm": r.rainfall_mm,
                            "temperature_max_c": r.temperature_max_c,
                            "temperature_min_c": r.temperature_min_c,
                            "evapotranspiration_mm": r.evapotranspiration_mm,
                        }
                        for r in cached
                    ],
                }
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=exc.message)


@router.get("/weather/nasa-power")
async def get_nasa_power_weather(
    village_id: int = Query(..., gt=0),
    days: int = Query(30, ge=7, le=90),
    db: Session = Depends(get_db),
):
    """Fetch satellite precipitation & climate summary from NASA POWER API."""
    village = _get_village_or_404(db, village_id)
    end_dt = date.today() - timedelta(days=5)
    start_dt = end_dt - timedelta(days=days - 1)
    try:
        return await fetch_nasa_power_daily(village, start_dt, end_dt)
    except ExternalWeatherError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=exc.message)


@router.get("/groundwater/{village_id}")
def get_groundwater(village_id: int, db: Session = Depends(get_db)):
    """Get groundwater observations, trend, and freshness in m bgl for a village."""
    village = _get_village_or_404(db, village_id)
    return compute_groundwater_summary(db, village, include_simulated=True)


@router.post("/groundwater/measurement", response_model=GroundwaterMeasurementOut, status_code=status.HTTP_201_CREATED)
def post_groundwater_measurement(payload: GroundwaterMeasurementCreate, db: Session = Depends(get_db)):
    """Record a manual or official groundwater observation (m bgl)."""
    _get_village_or_404(db, payload.village_id)
    try:
        return add_manual_groundwater_measurement(
            db=db,
            village_id=payload.village_id,
            well_id=payload.well_id,
            water_level_mbgl=payload.water_level_mbgl,
            observation_date=payload.observation_date,
            data_source=payload.data_source,
            provenance_type=payload.provenance_type,
            is_simulated=payload.is_simulated,
            notes=payload.notes,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))


@router.post("/data/import")
async def import_csv(
    village_id: int = Form(...),
    dataset_type: str = Form(..., description="groundwater | rainfall | demand_supply"),
    data_source: str = Form("CGWB / India-WRIS CSV Import"),
    provenance_type: str = Form("official_observation"),
    is_simulated: bool = Form(False),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """Import and validate CSV datasets (groundwater, rainfall, or demand_supply)."""
    village = _get_village_or_404(db, village_id)
    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only .csv files are accepted.")

    raw_bytes = await file.read()
    if len(raw_bytes) > settings.max_csv_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"CSV exceeds maximum size of {settings.max_csv_size_mb} MB.",
        )

    try:
        return import_csv_dataset(
            db=db,
            village=village,
            dataset_type=dataset_type.strip().lower(),
            filename=file.filename or "upload.csv",
            file_bytes=raw_bytes,
            data_source=data_source.strip(),
            provenance_type=provenance_type.strip(),
            is_simulated=is_simulated,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.get("/data/sources")
def list_data_sources(db: Session = Depends(get_db)):
    sources = db.query(DataSource).order_by(DataSource.id.asc()).all()
    history = db.query(DataImportHistory).order_by(DataImportHistory.imported_at.desc()).limit(30).all()

    # Query real sync metadata and record counts
    rain_count = db.query(RainfallObservation).filter(RainfallObservation.is_simulated.is_(False)).count()
    last_rain = (
        db.query(RainfallObservation)
        .filter(RainfallObservation.is_simulated.is_(False))
        .order_by(RainfallObservation.fetched_at.desc())
        .first()
    )
    gw_count = db.query(GroundwaterObservation).filter(GroundwaterObservation.is_simulated.is_(False)).count()
    last_gw = (
        db.query(GroundwaterObservation)
        .filter(GroundwaterObservation.is_simulated.is_(False))
        .order_by(GroundwaterObservation.created_at.desc())
        .first()
    )

    return {
        "sync_metrics": {
            "open_meteo": {
                "last_sync": last_rain.fetched_at.isoformat() if (last_rain and last_rain.fetched_at) else None,
                "records_stored": rain_count,
                "verification_status": "Active Real API Feed" if rain_count > 0 else "Pending Synchronization",
            },
            "cgwb": {
                "last_sync": last_gw.created_at.isoformat() if last_gw else None,
                "records_stored": gw_count,
                "verification_status": "Verified Official Field Dataset" if gw_count > 0 else "CSV Ingestion Available",
            },
        },
        "sources": [
            {
                "id": s.id,
                "name": s.name,
                "category": s.category,
                "provider_url": s.provider_url,
                "description": s.description,
                "is_official": s.is_official,
            }
            for s in sources
        ],
        "import_history": [
            {
                "id": h.id,
                "village_id": h.village_id,
                "dataset_type": h.dataset_type,
                "filename": h.filename,
                "data_source": h.data_source,
                "provenance_type": h.provenance_type,
                "rows_total": h.rows_total,
                "rows_inserted": h.rows_inserted,
                "rows_skipped_duplicate": h.rows_skipped_duplicate,
                "rows_rejected": h.rows_rejected,
                "validation_errors": h.validation_errors,
                "imported_at": h.imported_at.isoformat(),
            }
            for h in history
        ],
    }


@router.get("/data/test-connection")
async def test_external_apis():
    """Live probe to honestly verify external weather and government data connectivity."""
    results = {}
    async with httpx.AsyncClient(timeout=4.0) as client:
        # 1. Probe Open-Meteo Weather API
        try:
            r = await client.get("https://api.open-meteo.com/v1/forecast?latitude=18.3&longitude=83.9&current_weather=true")
            results["open_meteo"] = {
                "name": "Open-Meteo Weather API",
                "status": "OPERATIONAL" if r.status_code == 200 else f"HTTP {r.status_code}",
                "accessible": r.status_code == 200,
                "latency_ms": round(r.elapsed.total_seconds() * 1000, 1),
                "endpoint": "https://api.open-meteo.com/v1/forecast",
            }
        except Exception as exc:
            results["open_meteo"] = {
                "name": "Open-Meteo Weather API",
                "status": "UNREACHABLE",
                "accessible": False,
                "error": str(exc),
                "endpoint": "https://api.open-meteo.com/v1/forecast",
            }

        # 2. Probe NASA POWER API
        try:
            r = await client.get("https://power.larc.nasa.gov/api/system/manager/version")
            results["nasa_power"] = {
                "name": "NASA POWER Agroclimatology API",
                "status": "OPERATIONAL" if r.status_code == 200 else f"HTTP {r.status_code}",
                "accessible": r.status_code == 200,
                "latency_ms": round(r.elapsed.total_seconds() * 1000, 1),
                "endpoint": "https://power.larc.nasa.gov/api",
            }
        except Exception as exc:
            results["nasa_power"] = {
                "name": "NASA POWER Agroclimatology API",
                "status": "UNREACHABLE",
                "accessible": False,
                "error": str(exc),
                "endpoint": "https://power.larc.nasa.gov/api",
            }

        # 3. CGWB / India-WRIS
        results["cgwb_wris"] = {
            "name": "Central Ground Water Board (CGWB) / India-WRIS",
            "status": "OFFLINE_CSV_INTEGRATION",
            "accessible": True,
            "note": "Official hydrograph observations integrated via validated CSV import pipelines with m bgl standards.",
            "endpoint": "India-WRIS Ground Water Monitoring Portal",
        }

    return results


@router.post("/vision/analyze")
async def vision_analyze(
    file: UploadFile = File(...),
    resource_type: str = Form("water_tank"),
    village_id: Optional[int] = Form(None),
    resource_label: Optional[str] = Form(None),
    observation_date: Optional[date] = Form(None),
    tank_height_m: Optional[float] = Form(None),
    tank_diameter_m: Optional[float] = Form(None),
    reference_scale_pct: Optional[float] = Form(None),
    field_measurement_value: Optional[float] = Form(None),
    field_measurement_unit: Optional[str] = Form(None),
    db: Session = Depends(get_db),
):
    """AquaVision: Analyze uploaded JPG/PNG photograph of a water tank, open well, pond, or reservoir."""
    allowed_types = {"open_well", "water_tank", "village_pond", "small_reservoir"}
    if resource_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported resource_type '{resource_type}'. Choose from {sorted(allowed_types)}.",
        )

    if village_id is not None:
        _get_village_or_404(db, village_id)

    obs_dt = observation_date or date.today()
    raw_bytes = await file.read()

    try:
        result = analyze_water_image(
            filename=file.filename or "upload.jpg",
            content_type=file.content_type,
            raw_bytes=raw_bytes,
            resource_type=resource_type,
            observation_date=obs_dt,
            resource_label=resource_label,
            tank_height_m=tank_height_m,
            tank_diameter_m=tank_diameter_m,
            reference_scale_pct=reference_scale_pct,
            field_measurement_value=field_measurement_value,
            field_measurement_unit=field_measurement_unit,
        )
    except ImageValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    img_row = UploadedImage(
        village_id=village_id,
        filename=file.filename or result["stored_filename"],
        stored_path=result["stored_path"],
        annotated_path=result["annotated_path"],
        content_type=file.content_type or "image/jpeg",
        file_size_bytes=result["file_size_bytes"],
        width_px=result["width_px"],
        height_px=result["height_px"],
        observation_date=obs_dt,
    )
    db.add(img_row)
    db.flush()

    analysis_row = ImageAnalysisResult(
        image_id=img_row.id,
        village_id=village_id,
        resource_type=resource_type,
        resource_label=resource_label,
        visible_water_condition=result["visible_water_condition"],
        visible_water_coverage_pct=result["visible_water_coverage_pct"],
        estimated_level_pct=result["estimated_level_pct"],
        is_calibrated=result["is_calibrated"],
        calibration_details=result["calibration_details"],
        field_measurement_value=field_measurement_value,
        field_measurement_unit=field_measurement_unit,
        measurement_confidence=result["measurement_confidence"],
        method_label=result["method_label"],
        explanation=result["explanation"],
        limitations=result["limitations"],
        diagnostics=result["diagnostics"],
        observation_date=obs_dt,
    )
    db.add(analysis_row)
    db.commit()
    db.refresh(analysis_row)

    return {
        "analysis_id": analysis_row.id,
        "image_id": img_row.id,
        "village_id": village_id,
        "original_url": f"/uploads/{Path(result['stored_path']).name}",
        "annotated_url": f"/uploads/{Path(result['annotated_path']).name}",
        **{
            k: v
            for k, v in result.items()
            if k not in {"stored_path", "annotated_path", "stored_filename", "annotated_filename"}
        },
    }


@router.get("/vision/history")
def list_vision_history(village_id: Optional[int] = Query(None), db: Session = Depends(get_db)):
    """List saved AquaVision image analysis records for longitudinal comparison."""
    q = db.query(ImageAnalysisResult).order_by(ImageAnalysisResult.observation_date.desc(), ImageAnalysisResult.id.desc())
    if village_id is not None:
        q = q.filter(ImageAnalysisResult.village_id == village_id)
    rows = q.limit(50).all()
    items = []
    for r in rows:
        img = db.query(UploadedImage).filter(UploadedImage.id == r.image_id).first()
        items.append(
            {
                "analysis_id": r.id,
                "image_id": r.image_id,
                "village_id": r.village_id,
                "resource_type": r.resource_type,
                "resource_label": r.resource_label,
                "visible_water_condition": r.visible_water_condition,
                "visible_water_coverage_pct": r.visible_water_coverage_pct,
                "estimated_level_pct": r.estimated_level_pct,
                "is_calibrated": r.is_calibrated,
                "field_measurement_value": r.field_measurement_value,
                "field_measurement_unit": r.field_measurement_unit,
                "measurement_confidence": r.measurement_confidence,
                "observation_date": r.observation_date.isoformat(),
                "explanation": r.explanation,
                "limitations": r.limitations,
                "original_url": f"/uploads/{Path(img.stored_path).name}" if img else None,
                "annotated_url": f"/uploads/{Path(img.annotated_path).name}" if (img and img.annotated_path) else None,
            }
        )
    return {"count": len(items), "analyses": items}


@router.post("/vision/compare")
def vision_compare(payload: VisionCompareRequest, db: Session = Depends(get_db)):
    """Compare two saved AquaVision analyses across dates."""
    baseline = db.query(ImageAnalysisResult).filter(ImageAnalysisResult.id == payload.baseline_analysis_id).first()
    followup = db.query(ImageAnalysisResult).filter(ImageAnalysisResult.id == payload.followup_analysis_id).first()
    if not baseline or not followup:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or both analysis IDs not found.")
    b_img = db.query(UploadedImage).filter(UploadedImage.id == baseline.image_id).first()
    f_img = db.query(UploadedImage).filter(UploadedImage.id == followup.image_id).first()
    if not b_img or not f_img:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image metadata missing for comparison.")
    return compare_vision_analyses(baseline, followup, b_img, f_img)


@router.post("/prediction/run")
async def prediction_run(payload: PredictionRunRequest, db: Session = Depends(get_db)):
    """AquaPredict: Run independent water-balance shortage prediction for a village."""
    village = _get_village_or_404(db, payload.village_id)
    try:
        return await run_water_shortage_prediction(
            db=db,
            village=village,
            forecast_days=payload.forecast_days,
            daily_demand_override=payload.daily_demand_liters,
            daily_supply_override=payload.daily_supply_liters,
            available_storage_override=payload.available_storage_liters,
            total_capacity_override=payload.total_capacity_liters,
            use_cached_weather_if_offline=payload.use_cached_weather_if_offline,
            assume_dry_extended_scenario=payload.assume_dry_extended_scenario,
            try_ml_if_eligible=payload.try_ml_if_eligible,
        )
    except ExternalWeatherError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=exc.message)


@router.get("/prediction/{village_id}")
def get_latest_prediction(village_id: int, db: Session = Depends(get_db)):
    """Get the latest stored shortage prediction for a village."""
    village = _get_village_or_404(db, village_id)
    pred = (
        db.query(Prediction)
        .filter(Prediction.village_id == village.id)
        .order_by(Prediction.prediction_date.desc(), Prediction.id.desc())
        .first()
    )
    if not pred:
        return {
            "village_id": village.id,
            "village_name": village.name,
            "status": "NO_PREDICTION_YET",
            "message": "No shortage prediction has been run for this village yet.",
        }
    return {
        "status": "AVAILABLE",
        "prediction_id": pred.id,
        "village_id": village.id,
        "village_name": village.name,
        "prediction_date": pred.prediction_date.isoformat(),
        "forecast_horizon_days": pred.forecast_horizon_days,
        "is_extended_scenario": pred.is_extended_scenario,
        "method_used": pred.method_used,
        "supply_demand_gap_liters_per_day": pred.supply_demand_gap_liters_per_day,
        "storage_days_remaining": pred.storage_days_remaining,
        "rainfall_recent_mm": pred.rainfall_recent_mm,
        "rainfall_forecast_mm": pred.rainfall_forecast_mm,
        "rainfall_anomaly_pct": pred.rainfall_anomaly_pct,
        "groundwater_latest_mbgl": pred.groundwater_latest_mbgl,
        "groundwater_trend_mbgl_change": pred.groundwater_trend_mbgl_change,
        "risk_category": pred.risk_category,
        "heuristic_risk_score": pred.heuristic_risk_score,
        "data_confidence": pred.data_confidence,
        "missing_data": pred.missing_data,
        "data_freshness": pred.data_freshness,
        "forecast_series": pred.forecast_series,
        "is_simulated": pred.is_simulated,
        "simulated_warning": "SIMULATED DEMONSTRATION DATA – NOT A REAL OBSERVATION" if pred.is_simulated else None,
        "notes": pred.notes,
    }


@router.get("/risk/{village_id}")
def get_risk_assessment(village_id: int, db: Session = Depends(get_db)):
    """Get explainable risk assessment breakdown for a village."""
    village = _get_village_or_404(db, village_id)
    risk = (
        db.query(RiskAssessment)
        .filter(RiskAssessment.village_id == village.id)
        .order_by(RiskAssessment.created_at.desc(), RiskAssessment.id.desc())
        .first()
    )
    if not risk:
        return {
            "village_id": village.id,
            "village_name": village.name,
            "status": "NO_RISK_ASSESSMENT_YET",
            "score_methodology": HEURISTIC_SCORE_METHODOLOGY,
            "message": "Run AquaPredict for this village to compute an explainable heuristic risk assessment.",
        }
    return {
        "status": "AVAILABLE",
        "risk_id": risk.id,
        "village_id": village.id,
        "village_name": village.name,
        "risk_category": risk.risk_category,
        "heuristic_score": risk.heuristic_score,
        "score_disclaimer": "Heuristic score (0-100), not a statistically validated probability.",
        "score_methodology": risk.score_methodology,
        "contributing_factors": risk.contributing_factors,
        "data_confidence": risk.data_confidence,
        "missing_information": risk.missing_information,
        "forecast_period_label": risk.forecast_period_label,
        "recommended_action_summary": risk.recommended_action_summary,
        "is_simulated": risk.is_simulated,
        "simulated_warning": "SIMULATED DEMONSTRATION DATA – NOT A REAL OBSERVATION" if risk.is_simulated else None,
        "created_at": risk.created_at.isoformat(),
    }


@router.get("/explain/{village_id}")
def get_unified_explain(village_id: int, db: Session = Depends(get_db)):
    """AquaExplain: Unified water intelligence combining AquaVision & AquaPredict independently."""
    village = _get_village_or_404(db, village_id)
    return build_unified_intelligence(db, village)


@router.get("/interventions/catalog")
def get_intervention_catalog():
    return {
        "estimate_disclaimer": "Default costs and water savings are illustrative planning estimates; enter local quotations/measurements where known.",
        "catalog": STANDARD_INTERVENTION_CATALOG,
    }


@router.post("/interventions/optimize")
def post_optimize_interventions(payload: InterventionOptimizeRequest, db: Session = Depends(get_db)):
    """AquaAction: Optimize preventive water interventions within available budget."""
    if payload.village_id is not None:
        _get_village_or_404(db, payload.village_id)
    return optimize_interventions(
        db=db,
        available_budget_inr=payload.available_budget_inr,
        village_id=payload.village_id,
        daily_deficit_liters=payload.daily_deficit_liters,
        custom_actions=payload.custom_actions,
        include_standard_catalog=payload.include_standard_catalog,
    )


@router.get("/dashboard/{village_id}")
def get_dashboard(village_id: int, db: Session = Depends(get_db)):
    """Consolidated village dashboard payload aggregating weather, groundwater, vision, prediction, risk & actions."""
    village = _get_village_or_404(db, village_id)
    unified = build_unified_intelligence(db, village)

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
    rain_rows = (
        db.query(RainfallObservation)
        .filter(RainfallObservation.village_id == village.id)
        .order_by(RainfallObservation.observation_date.asc())
        .all()
    )
    latest_pred = (
        db.query(Prediction)
        .filter(Prediction.village_id == village.id)
        .order_by(Prediction.prediction_date.desc(), Prediction.id.desc())
        .first()
    )
    interventions = (
        db.query(RecommendedIntervention)
        .filter(RecommendedIntervention.village_id == village.id, RecommendedIntervention.selected.is_(True))
        .order_by(RecommendedIntervention.created_at.desc())
        .all()
    )

    return {
        "village": {
            "id": village.id,
            "name": village.name,
            "mandal": village.location.mandal,
            "district": village.location.district,
            "state": village.location.state,
            "latitude": village.location.latitude,
            "longitude": village.location.longitude,
            "coordinate_source": village.location.coordinate_source,
            "coordinate_verified": village.location.coordinate_verified,
            "is_demo_scenario": village.is_demo_scenario,
            "resources": [
                {
                    "id": r.id,
                    "name": r.name,
                    "resource_type": r.resource_type,
                    "is_calibrated": r.is_calibrated,
                }
                for r in village.water_resources
            ],
        },
        "water_profile": {
            "daily_demand_liters": latest_demand.daily_demand_liters if latest_demand else None,
            "daily_supply_liters": latest_supply.daily_supply_liters if latest_supply else None,
            "supply_demand_gap_liters_per_day": (
                round(latest_supply.daily_supply_liters - latest_demand.daily_demand_liters, 1)
                if (latest_demand and latest_supply)
                else None
            ),
            "available_storage_liters": latest_storage.available_storage_liters if latest_storage else None,
            "total_capacity_liters": latest_storage.total_capacity_liters if latest_storage else None,
            "observation_date": latest_demand.observation_date.isoformat() if latest_demand else None,
            "provenance": latest_demand.provenance_type if latest_demand else None,
        },
        "rainfall_summary": {
            "record_count": len(rain_rows),
            "latest_date": rain_rows[-1].observation_date.isoformat() if rain_rows else None,
            "latest_rainfall_mm": rain_rows[-1].rainfall_mm if rain_rows else None,
            "source": rain_rows[-1].data_source if rain_rows else None,
            "series": [
                {
                    "date": r.observation_date.isoformat(),
                    "rainfall_mm": r.rainfall_mm,
                    "temperature_max_c": r.temperature_max_c,
                    "record_type": r.record_type,
                }
                for r in rain_rows[-21:]
            ],
        },
        "forecast_series": latest_pred.forecast_series if latest_pred else [],
        "unified_intelligence": unified,
        "recommended_interventions": [
            {
                "id": a.id,
                "action_name": a.action_name,
                "category": a.category,
                "estimated_cost_inr": a.estimated_cost_inr,
                "expected_water_savings_liters_per_day": a.expected_water_savings_liters_per_day,
                "implementation_days": a.implementation_days,
                "feasibility": a.feasibility,
                "is_user_estimate": a.is_user_estimate,
                "rationale": a.rationale,
            }
            for a in interventions
        ],
    }


@router.post("/demo/load-scenario")
def api_load_demo_scenario(payload: DemoScenarioRequest, db: Session = Depends(get_db)):
    """Load an explicitly labeled simulated demonstration scenario for hackathon walkthroughs."""
    return load_demo_scenario(db, payload.scenario)


# ============================================================================
# AquaLocate: AI Underground Groundwater Potential Detection Endpoints
# ============================================================================


@router.post("/aqualocate/analyze")
async def analyze_aqualocate_potential(
    file: Optional[UploadFile] = File(None),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    area_km: float = Form(1.0),
    grid_resolution: int = Form(10),
    location_name: Optional[str] = Form(None),
    village_id: Optional[int] = Form(None),
    db: Session = Depends(get_db),
):
    """
    AquaLocate AI Underground Groundwater Potential Analysis.
    Accepts photograph of any landscape (fields, roads, forests, dry land, villages)
    or coordinates, extracts EXIF GPS if present or validates user pinned coordinates,
    and conducts GIS Multi-Criteria Weighted Overlay Analysis.
    """
    image_record = None
    target_lat = latitude
    target_lon = longitude
    gps_source = "manual_entry"

    if file and file.filename:
        # Validate format
        ext = Path(file.filename).suffix.lower()
        if ext not in {".jpg", ".jpeg", ".png"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported file format '{ext}'. AquaLocate accepts JPG, JPEG, and PNG images.",
            )

        content = await file.read()
        if len(content) > settings.max_image_size_mb * 1024 * 1024:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Image size exceeds {settings.max_image_size_mb}MB limit.",
            )

        # Check EXIF GPS if user didn't explicitly pass coordinates
        if target_lat is None or target_lon is None:
            exif_gps = extract_exif_gps(content)
            if exif_gps:
                target_lat, target_lon = exif_gps
                gps_source = "exif_metadata"
            else:
                # If neither EXIF GPS nor manual coordinates are given, return 422 with clear guidance
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail={
                        "code": "GPS_COORDINATES_REQUIRED",
                        "message": "Photograph does not contain embedded EXIF GPS tags. Please select or pin the exact location on the interactive map, or enter latitude and longitude.",
                    },
                )
        else:
            gps_source = "map_pin" if not location_name else "manual_entry"

        # Save uploaded image
        upload_dir = Path(settings.upload_dir)
        upload_dir.mkdir(parents=True, exist_ok=True)
        filename = f"locate_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}_{file.filename}"
        stored_path = upload_dir / filename
        with open(stored_path, "wb") as f_out:
            f_out.write(content)

        # Inspect dimensions with PIL
        try:
            from PIL import Image as PilImage
            with PilImage.open(stored_path) as pil_img:
                w, h = pil_img.size
        except Exception:
            w, h = 800, 600

        image_record = UploadedImage(
            village_id=village_id,
            filename=file.filename,
            stored_path=str(stored_path),
            content_type=file.content_type or "image/jpeg",
            file_size_bytes=len(content),
            width_px=w,
            height_px=h,
            observation_date=date.today(),
        )
        db.add(image_record)
        db.flush()
    else:
        # No photo uploaded - coordinate only mode
        if target_lat is None or target_lon is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Either upload a photograph with GPS metadata or provide latitude and longitude coordinates.",
            )

    # Validate coordinate bounds
    if not (-90.0 <= target_lat <= 90.0 and -180.0 <= target_lon <= 180.0):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Coordinates ({target_lat}, {target_lon}) out of bounds.",
        )

    # Validate area constraint
    if area_km < 0.2 or area_km > 25.0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Analysis area must be between 0.2 km and 25.0 km.",
        )

    grid_resolution = int(np.clip(grid_resolution, 5, 20))

    # Run GIS Multi-Criteria Weighted Overlay Analysis
    analysis_dict = compute_groundwater_potential_spatial_analysis(
        lat=target_lat,
        lon=target_lon,
        area_km=area_km,
        grid_resolution=grid_resolution,
        location_name=location_name,
        db=db,
    )

    # Persist in DB
    record = AquaLocateAnalysis(
        image_id=image_record.id if image_record else None,
        village_id=village_id,
        location_name=analysis_dict["location_name"],
        center_latitude=analysis_dict["center_latitude"],
        center_longitude=analysis_dict["center_longitude"],
        gps_source=gps_source,
        area_km=area_km,
        grid_resolution=grid_resolution,
        overall_potential_category=analysis_dict["overall_potential_category"],
        mean_potential_score=analysis_dict["mean_potential_score"],
        high_potential_area_pct=analysis_dict["high_potential_area_pct"],
        geological_formation=analysis_dict["geological_formation"],
        dominant_soil=analysis_dict["dominant_soil"],
        terrain_elevation_range_m=analysis_dict["terrain_elevation_range_m"],
        mean_slope_degrees=analysis_dict["mean_slope_degrees"],
        drainage_density_km_per_sqkm=analysis_dict["drainage_density_km_per_sqkm"],
        rainfall_annual_mm=analysis_dict["rainfall_annual_mm"],
        methodology=analysis_dict["methodology"],
        factor_weights=analysis_dict["factor_weights"],
        geojson_grid=analysis_dict["geojson_grid"],
        contributing_factors=analysis_dict["contributing_factors"],
        nearby_verified_wells=analysis_dict["nearby_verified_wells"],
        data_completeness_pct=analysis_dict["data_completeness_pct"],
        data_sources_used=analysis_dict["data_sources_used"],
        confidence_level=analysis_dict["confidence_level"],
        scientific_limitations=analysis_dict["scientific_limitations"],
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    analysis_dict["analysis_id"] = record.id
    analysis_dict["created_at"] = record.created_at.isoformat()
    analysis_dict["image_url"] = f"/uploads/{Path(image_record.stored_path).name}" if image_record else None
    analysis_dict["gps_source"] = gps_source
    return analysis_dict


@router.get("/aqualocate/result/{analysis_id}")
def get_aqualocate_result(analysis_id: int, db: Session = Depends(get_db)):
    """Retrieve full AquaLocate analysis report and spatial statistics."""
    record = db.query(AquaLocateAnalysis).filter(AquaLocateAnalysis.id == analysis_id).first()
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"AquaLocate analysis {analysis_id} not found.",
        )
    return {
        "analysis_id": record.id,
        "location_name": record.location_name,
        "center_latitude": record.center_latitude,
        "center_longitude": record.center_longitude,
        "gps_source": record.gps_source,
        "area_km": record.area_km,
        "grid_resolution": record.grid_resolution,
        "overall_potential_category": record.overall_potential_category,
        "mean_potential_score": record.mean_potential_score,
        "high_potential_area_pct": record.high_potential_area_pct,
        "geological_formation": record.geological_formation,
        "dominant_soil": record.dominant_soil,
        "terrain_elevation_range_m": record.terrain_elevation_range_m,
        "mean_slope_degrees": record.mean_slope_degrees,
        "drainage_density_km_per_sqkm": record.drainage_density_km_per_sqkm,
        "rainfall_annual_mm": record.rainfall_annual_mm,
        "methodology": record.methodology,
        "factor_weights": record.factor_weights,
        "geojson_grid": record.geojson_grid,
        "contributing_factors": record.contributing_factors,
        "nearby_verified_wells": record.nearby_verified_wells,
        "data_completeness_pct": record.data_completeness_pct,
        "data_sources_used": record.data_sources_used,
        "confidence_level": record.confidence_level,
        "scientific_limitations": record.scientific_limitations,
        "image_url": f"/uploads/{Path(record.image.stored_path).name}" if record.image else None,
        "created_at": record.created_at.isoformat(),
    }


@router.get("/aqualocate/map/{analysis_id}")
def get_aqualocate_map(analysis_id: int, db: Session = Depends(get_db)):
    """Retrieve GeoJSON map layers, polygon cells, and verified pins for AquaLocate."""
    record = db.query(AquaLocateAnalysis).filter(AquaLocateAnalysis.id == analysis_id).first()
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"AquaLocate analysis {analysis_id} not found.",
        )
    return {
        "analysis_id": record.id,
        "center": [record.center_latitude, record.center_longitude],
        "area_km": record.area_km,
        "geojson": record.geojson_grid,
        "legend": GWP_COLOR_PALETTE,
        "overall_potential_category": record.overall_potential_category,
        "mean_potential_score": record.mean_potential_score,
        "nearby_wells": record.nearby_verified_wells,
    }


@router.get("/aqualocate/explain/{analysis_id}")
def get_aqualocate_explain(analysis_id: int, db: Session = Depends(get_db)):
    """Explainable intelligence breakdown for AquaLocate."""
    record = db.query(AquaLocateAnalysis).filter(AquaLocateAnalysis.id == analysis_id).first()
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"AquaLocate analysis {analysis_id} not found.",
        )
    return {
        "analysis_id": record.id,
        "category": record.overall_potential_category,
        "score": record.mean_potential_score,
        "geology": record.geological_formation,
        "soil": record.dominant_soil,
        "elevation_range": record.terrain_elevation_range_m,
        "mean_slope": record.mean_slope_degrees,
        "drainage_density": record.drainage_density_km_per_sqkm,
        "contributing_factors": record.contributing_factors,
        "factor_weights": record.factor_weights,
        "scientific_limitations": record.scientific_limitations,
        "data_sources": record.data_sources_used,
        "confidence_level": record.confidence_level,
    }


@router.post("/aqualocate/groundwater-observation", status_code=status.HTTP_201_CREATED, response_model=AquaLocateObservationOut)
def add_aqualocate_observation(payload: AquaLocateObservationCreate, db: Session = Depends(get_db)):
    """Record a verified field well observation with GPS coordinates in m bgl."""
    try:
        obs_date = date.fromisoformat(payload.observation_date)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid observation_date '{payload.observation_date}' (format must be YYYY-MM-DD)",
        )

    obs = AquaLocateObservation(
        analysis_id=payload.analysis_id,
        well_id=payload.well_id,
        latitude=payload.latitude,
        longitude=payload.longitude,
        water_level_mbgl=payload.water_level_mbgl,
        observation_date=obs_date,
        data_source=payload.data_source,
        provenance_type=payload.provenance_type,
        is_verified=True,
        notes=payload.notes,
    )
    db.add(obs)
    db.commit()
    db.refresh(obs)
    return obs


@router.post("/aqualocate/import-observations")
async def import_aqualocate_observations_csv(
    file: UploadFile = File(...),
    analysis_id: Optional[int] = Form(None),
    data_source: str = Form("Verified Field GPS Piezometer Survey"),
    db: Session = Depends(get_db),
):
    """Batch import verified groundwater depth observations with latitude & longitude."""
    ext = Path(file.filename or "").suffix.lower()
    if ext != ".csv":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File must be a CSV (.csv)")

    content = await file.read()
    try:
        df = pd.read_csv(io.BytesIO(content))
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Failed to parse CSV: {exc}")

    required_cols = {"well_id", "latitude", "longitude", "water_level_mbgl", "observation_date"}
    missing = required_cols - set(df.columns)
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Missing required columns in CSV: {sorted(missing)}",
        )

    rows_total = len(df)
    rows_inserted = 0
    rows_skipped_duplicate = 0
    rows_rejected = 0
    errors = []

    seen_keys = set()
    for idx, row in df.iterrows():
        row_num = int(idx) + 2
        well_id = str(row.get("well_id", "")).strip()
        if not well_id or well_id.lower() == "nan":
            rows_rejected += 1
            errors.append(f"Row {row_num}: Missing well_id")
            continue

        try:
            r_lat = float(row.get("latitude"))
            r_lon = float(row.get("longitude"))
            r_depth = float(row.get("water_level_mbgl"))
        except (TypeError, ValueError):
            rows_rejected += 1
            errors.append(f"Row {row_num}: Invalid numeric coordinates or water_level_mbgl")
            continue

        if not (-90.0 <= r_lat <= 90.0 and -180.0 <= r_lon <= 180.0):
            rows_rejected += 1
            errors.append(f"Row {row_num}: Coordinates out of bounds")
            continue

        if r_depth < 0 or r_depth > 300:
            rows_rejected += 1
            errors.append(f"Row {row_num}: water_level_mbgl must be between 0 and 300")
            continue

        try:
            obs_date = date.fromisoformat(str(row.get("observation_date")).strip())
        except ValueError:
            rows_rejected += 1
            errors.append(f"Row {row_num}: Invalid date format (YYYY-MM-DD required)")
            continue

        key = (well_id, round(r_lat, 5), round(r_lon, 5), obs_date.isoformat())
        if key in seen_keys:
            rows_skipped_duplicate += 1
            continue

        existing = (
            db.query(AquaLocateObservation)
            .filter(
                AquaLocateObservation.well_id == well_id,
                AquaLocateObservation.observation_date == obs_date,
            )
            .first()
        )
        if existing:
            rows_skipped_duplicate += 1
            seen_keys.add(key)
            continue

        seen_keys.add(key)
        row_src = str(row.get("data_source")).strip() if "data_source" in df.columns and not pd.isna(row.get("data_source")) else data_source
        obs = AquaLocateObservation(
            analysis_id=analysis_id,
            well_id=well_id,
            latitude=r_lat,
            longitude=r_lon,
            water_level_mbgl=r_depth,
            observation_date=obs_date,
            data_source=row_src,
            provenance_type="official_observation",
            is_verified=True,
            notes=str(row.get("notes")) if "notes" in df.columns and not pd.isna(row.get("notes")) else None,
        )
        db.add(obs)
        rows_inserted += 1

    db.commit()

    return {
        "rows_total": rows_total,
        "rows_inserted": rows_inserted,
        "rows_skipped_duplicate": rows_skipped_duplicate,
        "rows_rejected": rows_rejected,
        "validation_errors": errors[:25],
    }


@router.get("/aqualocate/analyses")
def list_recent_aqualocate_analyses(limit: int = 10, db: Session = Depends(get_db)):
    """List recent AquaLocate analyses."""
    items = (
        db.query(AquaLocateAnalysis)
        .order_by(AquaLocateAnalysis.created_at.desc())
        .limit(min(limit, 50))
        .all()
    )
    return [
        {
            "id": a.id,
            "location_name": a.location_name,
            "center_latitude": a.center_latitude,
            "center_longitude": a.center_longitude,
            "area_km": a.area_km,
            "overall_potential_category": a.overall_potential_category,
            "mean_potential_score": a.mean_potential_score,
            "high_potential_area_pct": a.high_potential_area_pct,
            "geological_formation": a.geological_formation,
            "created_at": a.created_at.isoformat(),
        }
        for a in items
    ]
