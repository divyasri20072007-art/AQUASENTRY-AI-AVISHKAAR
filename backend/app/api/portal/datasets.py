"""Dataset Inventory & Synchronization Status router (reads real datasets_01_30_catalog.json)."""

import json
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.config import BASE_DIR
from app.database.session import get_db
from app.models.entities import DatasetSyncLog

router = APIRouter(prefix="/api/datasets", tags=["Dataset Management"])

DATASETS_ROOT = BASE_DIR.parent / "data" / "datasets_01_30"
CATALOG_PATH = DATASETS_ROOT / "datasets_01_30_catalog.json"

MODULE_MAP = {
    "01": "aquawater", "02": "aquawater", "03": "aquawater", "04": "aquaground",
    "05": "aquaagri", "06": "aquawater", "07": "unassigned", "08": "unassigned",
    "09": "aquawater", "10": "common", "11": "common", "12": "aquaground",
    "13": "aquaground", "14": "aquaagri", "15": "aquaground", "16": "aquawater",
    "17": "aquaagri", "18": "aquaground", "19": "aquaground", "20": "unassigned",
    "21": "aquaagri", "22": "aquaagri", "23": "aquaagri", "24": "aquaagri",
    "25": "aquaagri", "26": "aquawater", "27": "aquaagri", "28": "aquawater",
    "29": "aquaground", "30": "common",
}

SYNC_POLICY = {
    "01": ("MANUAL_DOWNLOAD", "IMD Rainfall PDFs (all-India; AP extraction manual) + LGD AP directory ZIP"),
    "02": ("PERIODIC_MANUAL_UPDATE", "APWRIMS Reservoir Details HTML-Excel .xls export (Dec 20, 2026)"),
    "03": ("PERIODIC_MANUAL_UPDATE", "APWRIMS MI Tank Fill Report HTML-Excel .xls export (Dec 20, 2026)"),
    "04": ("PERIODIC_MANUAL_UPDATE", "APWRIMS GW Levels, DFMS flow meters & APT HTML-Excel .xls exports"),
    "05": ("PERIODIC_MANUAL_UPDATE", "APWRIMS district Soil Moisture summary (5/30/100/150 cm) HTML-Excel .xls"),
    "06": ("AUTOMATIC_GIS_SERVICE", "APWRIMS GeoServer WFS (tested HTTP 200; manual sync available)"),
    "10": ("AUTOMATIC_GIS_SERVICE", "Planetary Computer STAC cop-dem-glo-90/30"),
    "11": ("DERIVED_FROM_EXISTING_DATA", "Derived locally from Dataset 10 DEM"),
    "12": ("HISTORICAL_STATIC_DATA", "Bhuvan 1:50k & Macrostrat v2 (GSI Bhukosh login-gated)"),
    "13": ("HISTORICAL_STATIC_DATA", "Bhuvan RGNDWM 1:50k static polygons"),
    "14": ("AUTOMATIC_GIS_SERVICE", "ISRIC SoilGrids 2.0 WCS (EC/P/K unavailable)"),
    "15": ("HISTORICAL_STATIC_DATA", "Bhuvan 1:50k lineaments & GEM 2020"),
    "16": ("DERIVED_FROM_EXISTING_DATA", "HydroSHEDS + India-WRIS + local D8 density"),
    "17": ("AUTOMATIC_GIS_SERVICE", "Planetary Computer STAC io-lulc-annual-v02 (2023 verified)"),
    "18": ("PERIODIC_MANUAL_UPDATE", "CGWB GWR 2020/2025 & NAQUIM"),
    "19": ("AUTOMATIC_GIS_SERVICE", "India-WRIS FeatureServer & APWRIMS WFS"),
    "21": ("MANUAL_DOWNLOAD", "Live Agmarknet CAPTCHA-gated; data.gov.in API key required"),
    "22": ("PERIODIC_MANUAL_UPDATE", "Annual AP Finance Socio-Economic Survey PDF"),
    "23": ("AUTOMATIC_GIS_SERVICE", "Planetary Computer MOD16A3GF (8-day MOD16A2 needs Earthdata Login)"),
    "24": ("AUTOMATIC_API", "NOAA NCEI GHCNh + NASA POWER API"),
    "25": ("AUTOMATIC_API", "NOAA NCEI GHCNh + NASA POWER API"),
    "26": ("AUTOMATIC_API", "IMD API key required (HTTP 401); Open-Meteo open supplement"),
    "27": ("AUTOMATIC_GIS_SERVICE", "Planetary Computer MOD13Q1.061 STAC"),
    "28": ("AUTOMATIC_API", "GDACS disaster API open; HDX GLIDE archive"),
    "29": ("PERIODIC_MANUAL_UPDATE", "CGWB January 2026 PDF parsed (593 AP wells)"),
    "30": ("HISTORICAL_STATIC_DATA", "Census of India 2011 PCA ONLY (not 2026 pop)"),
}


def _load_catalog() -> dict:
    if not CATALOG_PATH.exists():
        return {"total_folders": 0, "available_count": 0, "partial_count": 0, "missing_count": 0, "datasets": []}
    return json.loads(CATALOG_PATH.read_text(encoding="utf-8"))


@router.get("/catalog")
def get_dataset_catalog(
    status: Optional[str] = Query(default=None),
    module: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    raw = _load_catalog()
    sync_logs = {l.dataset_number: l for l in db.query(DatasetSyncLog).order_by(DatasetSyncLog.created_at.desc()).all()}

    enriched = []
    for ds in raw.get("datasets", []):
        num = ds["dataset_number"]
        mod = MODULE_MAP.get(num, "unassigned")
        method, sync_note = SYNC_POLICY.get(num, ("MANUAL_DOWNLOAD", "Missing locally — not synced"))
        log = sync_logs.get(num)

        meta_path = DATASETS_ROOT / ds["folder"] / "Metadata" / f"Dataset_{num}_Metadata.json"
        meta = {}
        if meta_path.exists():
            try:
                meta = json.loads(meta_path.read_text(encoding="utf-8"))
            except Exception:
                meta = {}

        item = {
            **ds,
            "module": mod,
            "sync_method": method,
            "sync_note": sync_note,
            "live_sync_connected": False,  # Phase 2 will wire & test real schedulers
            "last_successful_sync": log.last_sync_at.isoformat() if (log and log.last_sync_at) else meta.get("last_successful_synchronization", "Not synced in app DB"),
            "latest_observation_date": meta.get("latest_observation_date") or (log.latest_observation_date if log else "Unavailable"),
            "validation_status": meta.get("validation_status", "Verified on disk" if ds["status"] != "MISSING" else "Unavailable"),
            "source_organization": meta.get("official_source_organization", "See dataset README / Metadata"),
            "source_url": meta.get("source_webpage_url"),
            "known_limitations": meta.get("known_limitations"),
        }
        if status and item["status"].upper() != status.upper():
            continue
        if module and item["module"].lower() != module.lower():
            continue
        enriched.append(item)

    return {
        "generated_at": raw.get("generated_at"),
        "location": str(DATASETS_ROOT),
        "total_folders": raw.get("total_folders", 0),
        "available_count": raw.get("available_count", 0),
        "partial_count": raw.get("partial_count", 0),
        "missing_count": raw.get("missing_count", 0),
        "total_size_mb": raw.get("total_size_mb", 0),
        "phase_note": "Displays verified on-disk dataset inventory. Automated sync runs only for connected open APIs.",
        "datasets": enriched,
    }


@router.get("/boundaries")
def get_ap_boundaries():
    b_dir = DATASETS_ROOT / "00_AP_Boundaries"
    if not b_dir.exists():
        raise HTTPException(status_code=404, detail="Boundaries folder missing")
    return {
        "files": [f.name for f in sorted(b_dir.iterdir()) if f.is_file()],
        "note": "Harmonized Andhra Pradesh 26-district, 670-mandal & 18,395-village reference boundaries.",
    }
