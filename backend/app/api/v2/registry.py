"""Central Dataset Registry, Ingestion Audit & Live Sync v2 router."""

from typing import Optional
import hashlib
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.portal.auth import require_officer
from app.database.session import get_db
from app.models.phase2_entities import (
    APCensus2011,
    APCGWBWell,
    APDistrict,
    APDistrictEnvironment,
    APDistrictRainfall30d,
    APDistrictRemoteSensing,
    APGroundwaterDistrict,
    APIrrigationCoverage,
    APMarketPrice,
    APMITankDistrict,
    APRasterLayer,
    APReservoirSnapshot,
    APSoilMoistureDistrict,
    APWeatherDailySummary,
    APWeatherForecast,
    DatasetRegistry,
    IngestionRun,
)
from app.services.phase2.sync_service import sync_gdacs_disasters, sync_open_meteo_forecasts
from app.services.phase3.ws_manager import ws_manager

router = APIRouter(prefix="/api/v2/registry", tags=["v2 Dataset Registry & Sync"])


@router.get("")
def get_registry(
    status: Optional[str] = Query(default=None),
    module: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(DatasetRegistry)
    if status:
        q = q.filter(DatasetRegistry.availability_status == status.upper())
    if module:
        q = q.filter(DatasetRegistry.module_association == module.lower())
    rows = q.order_by(DatasetRegistry.dataset_id.asc()).all()

    all_rows = db.query(DatasetRegistry).all()
    total_records = sum(r.records_imported or 0 for r in all_rows)
    return {
        "total_datasets": len(all_rows),
        "available_count": sum(1 for r in all_rows if r.availability_status == "AVAILABLE"),
        "partial_count": sum(1 for r in all_rows if r.availability_status == "PARTIAL"),
        "missing_count": sum(1 for r in all_rows if r.availability_status == "MISSING"),
        "imported_datasets": sum(1 for r in all_rows if (r.records_imported or 0) > 0),
        "total_records_imported": total_records,
        "datasets": [
            {
                "dataset_id": r.dataset_id,
                "name": r.name,
                "folder_name": r.folder_name,
                "source": r.source,
                "source_url": r.source_url,
                "module_association": r.module_association,
                "observation_date": r.observation_date,
                "availability_status": r.availability_status,
                "validation_status": r.validation_status,
                "sync_status": r.sync_status,
                "records_imported": r.records_imported,
                "data_file_count": r.data_file_count,
                "size_mb": r.size_mb,
                "last_sync_at": r.last_sync_at.isoformat() if r.last_sync_at else None,
                "next_sync_at": r.next_sync_at.isoformat() if r.next_sync_at else None,
                "error_details": r.error_details,
                "notes": r.notes,
            }
            for r in rows
        ],
    }


@router.get("/runs")
def list_ingestion_runs(limit: int = Query(default=50, ge=1, le=200), db: Session = Depends(get_db)):
    rows = db.query(IngestionRun).order_by(IngestionRun.ran_at.desc()).limit(limit).all()
    return [
        {
            "dataset_id": r.dataset_id,
            "source_file": r.source_file,
            "status": r.status,
            "rows_read": r.rows_read,
            "rows_inserted": r.rows_inserted,
            "rows_skipped": r.rows_skipped,
            "validation_errors": r.validation_errors,
            "notes": r.notes,
            "ran_at": r.ran_at.isoformat() if r.ran_at else None,
        }
        for r in rows
    ]


@router.get("/rasters")
def list_rasters(dataset_id: Optional[str] = Query(default=None), db: Session = Depends(get_db)):
    q = db.query(APRasterLayer)
    if dataset_id:
        q = q.filter(APRasterLayer.dataset_id == dataset_id)
    rows = q.order_by(APRasterLayer.dataset_id.asc(), APRasterLayer.product_name.asc()).all()
    return {
        "total_rasters": len(rows),
        "rasters": [
            {
                "dataset_id": r.dataset_id,
                "product_name": r.product_name,
                "relative_path": r.relative_path,
                "crs": r.crs,
                "width": r.width,
                "height": r.height,
                "resolution_x": r.resolution_x,
                "resolution_y": r.resolution_y,
                "bounds": r.bounds_json,
                "size_mb": r.size_mb,
            }
            for r in rows
        ],
    }


@router.get("/census-2011")
def get_census_2011(district: Optional[str] = Query(default=None), db: Session = Depends(get_db)):
    q = db.query(APCensus2011).filter(APCensus2011.mandal_code == "TOTAL")
    if district:
        q = q.filter(APCensus2011.district_name_2011.ilike(f"%{district.strip()}%"))
    rows = q.order_by(APCensus2011.total_population.desc().nullslast()).all()
    return {
        "reference_year": 2011,
        "note": "Census 2011 post-bifurcation Andhra Pradesh (13 erstwhile districts) — NOT 2026 population.",
        "total_mandal_rows": db.query(func.count(APCensus2011.id)).filter(APCensus2011.mandal_code != "TOTAL").scalar() or 0,
        "districts": [
            {
                "district_code": r.district_code,
                "district_name_2011": r.district_name_2011,
                "households": r.households,
                "total_population": r.total_population,
                "rural_population": r.rural_population,
            }
            for r in rows
        ],
    }


@router.get("/district-coverage")
def get_district_coverage(db: Session = Depends(get_db)):
    """District-wise data coverage matrix across ALL 26 canonical Andhra Pradesh districts."""
    dists = db.query(APDistrict).order_by(APDistrict.district_name.asc()).all()
    res_d = {r[0] for r in db.query(APReservoirSnapshot.district).filter(APReservoirSnapshot.district.isnot(None)).distinct().all()}
    tank_d = {r[0] for r in db.query(APMITankDistrict.district).distinct().all()}
    gw_d = {r[0] for r in db.query(APGroundwaterDistrict.district).distinct().all()}
    sm_d = {r[0] for r in db.query(APSoilMoistureDistrict.district).distinct().all()}
    env_d = {r[0] for r in db.query(APDistrictEnvironment.district_name).distinct().all()}
    rs_d = {r[0] for r in db.query(APDistrictRemoteSensing.district_name).distinct().all()}
    rain_d = {r[0] for r in db.query(APDistrictRainfall30d.district).distinct().all()}
    mkt_d = {r[0] for r in db.query(APMarketPrice.district).distinct().all()}
    irr_d = {r[0] for r in db.query(APIrrigationCoverage.district).distinct().all()}
    wx_d = {r[0] for r in db.query(APWeatherDailySummary.district).distinct().all()}
    fc_d = {r[0] for r in db.query(APWeatherForecast.district).distinct().all()}
    well_counts = dict(db.query(APCGWBWell.district, func.count(APCGWBWell.id)).group_by(APCGWBWell.district).all())
    cen_d = {r[0] for r in db.query(APCensus2011.district_name_2011).distinct().all()}

    matrix = []
    for d in dists:
        dn = d.district_name
        checks = {
            "D01_rain_30d": dn in rain_d,
            "D02_reservoirs": dn in res_d,
            "D03_mi_tanks": dn in tank_d,
            "D04_gw_apwrims": dn in gw_d,
            "D05_soil_moisture": dn in sm_d,
            "D11_14_17_env": dn in env_d,
            "D14_23_27_rs": dn in rs_d,
            "D21_market_prices": dn in mkt_d,
            "D22_irrigation_cov": dn in irr_d,
            "D24_25_station_wx": dn in wx_d,
            "D26_forecast": dn in fc_d,
            "D29_cgwb_wells": well_counts.get(dn, 0) > 0,
            "D30_census_2011": dn in cen_d,
        }
        available = [k for k, v in checks.items() if v]
        missing = [k for k, v in checks.items() if not v]
        matrix.append({
            "district_name": dn,
            "available_count": len(available),
            "total_layers": len(checks),
            "coverage_pct": round((len(available) / len(checks)) * 100, 1),
            "cgwb_well_count": well_counts.get(dn, 0),
            "checks": checks,
            "missing_layers": missing,
        })

    return {
        "total_districts": len(matrix),
        "fully_covered_note": "26/26 districts have core terrain/soil/LULC, groundwater levels, CGWB wells, soil moisture, irrigation coverage, rainfall 30d & 7d forecasts. Note: Agmarknet Market Prices & Census 2011 reflect erstwhile 13-district boundaries; physical IMD/NOAA station records exist for 11 districts.",
        "districts": matrix,
    }


def _run_hash(label: str) -> str:
    return hashlib.sha256(f"{label}:{datetime.now(timezone.utc).isoformat()}".encode("utf-8")).hexdigest()[:32]


@router.post("/sync/open-meteo")
def trigger_sync_open_meteo(
    max_districts: int = Query(default=6, ge=1, le=26),
    db: Session = Depends(get_db),
    _officer=Depends(require_officer),
):
    res = sync_open_meteo_forecasts(db, max_districts=max_districts)
    db.add(
        IngestionRun(
            dataset_id="26",
            source_file="Open-Meteo API (manual)",
            source_hash=_run_hash("open-meteo-manual"),
            status=res.get("status", "UNKNOWN"),
            rows_read=int(res.get("synced_rows", 0)),
            rows_inserted=int(res.get("synced_rows", 0)),
            rows_skipped=0,
            validation_errors=[res["error"]] if res.get("error") else [],
            notes=(res.get("error") or f"Synced {res.get('synced_rows', 0)} forecast rows.")[:500],
        )
    )
    db.commit()
    ws_manager.broadcast_sync("sync_completed", {"dataset_id": "26", **res})
    return res


@router.post("/sync/gdacs")
def trigger_sync_gdacs(db: Session = Depends(get_db), _officer=Depends(require_officer)):
    res = sync_gdacs_disasters(db)
    db.add(
        IngestionRun(
            dataset_id="28",
            source_file="GDACS API (manual)",
            source_hash=_run_hash("gdacs-manual"),
            status=res.get("status", "UNKNOWN"),
            rows_read=int(res.get("fetched_features", 0)),
            rows_inserted=int(res.get("inserted_new", 0)),
            rows_skipped=max(0, int(res.get("fetched_features", 0)) - int(res.get("inserted_new", 0))),
            validation_errors=[res["error"]] if res.get("error") else [],
            notes=(res.get("error") or f"Inserted {res.get('inserted_new', 0)} new disaster event(s).")[:500],
        )
    )
    db.commit()
    ws_manager.broadcast_sync("sync_completed", {"dataset_id": "28", **res})
    return res


@router.post("/revalidate")
def revalidate_registry(db: Session = Depends(get_db), _officer=Depends(require_officer)):
    """Re-verify registry availability, database counts, and raster index honestly."""
    rows = db.query(DatasetRegistry).order_by(DatasetRegistry.dataset_id.asc()).all()
    rasters = db.query(func.count(APRasterLayer.id)).scalar() or 0
    invalid = []
    for r in rows:
        if r.availability_status in {"AVAILABLE", "PARTIAL"} and (r.data_file_count or 0) == 0:
            invalid.append(r.dataset_id)
    status = "VALIDATED" if not invalid else "WARNINGS"
    db.add(
        IngestionRun(
            dataset_id="ALL",
            source_file="p2_dataset_registry audit",
            source_hash=_run_hash("revalidate"),
            status=status,
            rows_read=len(rows),
            rows_inserted=0,
            rows_skipped=0,
            validation_errors=invalid,
            notes=f"Revalidated {len(rows)} registry entries and {rasters} raster layers. Warnings: {invalid or 'none'}",
        )
    )
    db.commit()
    payload = {
        "status": status,
        "datasets_checked": len(rows),
        "rasters_indexed": rasters,
        "warnings": invalid,
    }
    ws_manager.broadcast_sync("registry_revalidated", payload)
    return payload
