"""AP Boundaries & 18,026-Village Search router (00_AP_Boundaries)."""

import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from sqlalchemy import distinct
from sqlalchemy.orm import Session

from app.config import BASE_DIR
from app.database.session import get_db
from app.models.phase2_entities import APDistrict, APVillageIndex

router = APIRouter(prefix="/api/v2/boundaries", tags=["v2 Boundaries"])

BOUNDARY_DIR = BASE_DIR.parent / "data" / "datasets_01_30" / "00_AP_Boundaries"
ALLOWED_GEOJSON = {
    "state": "ap_state.geojson",
    "districts": "ap_26_districts.geojson",
    "mandals": "ap_670_mandals.geojson",
}


@router.get("/districts")
def list_districts(db: Session = Depends(get_db)):
    rows = db.query(APDistrict).order_by(APDistrict.district_name.asc()).all()
    return [
        {
            "district_id": r.district_id,
            "district_name": r.district_name,
            "centroid_lat": r.centroid_lat,
            "centroid_lon": r.centroid_lon,
            "area_sqkm": r.area_sqkm,
            "boundary_year": r.boundary_year,
        }
        for r in rows
    ]


@router.get("/mandals")
def list_mandals(district: Optional[str] = Query(default=None), db: Session = Depends(get_db)):
    q = db.query(distinct(APVillageIndex.mandal_name), APVillageIndex.district_name)
    if district and district.strip():
        q = q.filter(APVillageIndex.district_name.ilike(f"%{district.strip()}%"))
    rows = q.order_by(APVillageIndex.district_name.asc(), APVillageIndex.mandal_name.asc()).limit(1000).all()
    return [{"mandal_name": r[0], "district_name": r[1]} for r in rows]


@router.get("/villages")
def search_villages(
    q: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
    mandal: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    qry = db.query(APVillageIndex)
    if district and district.strip():
        qry = qry.filter(APVillageIndex.district_name.ilike(f"%{district.strip()}%"))
    if mandal and mandal.strip():
        qry = qry.filter(APVillageIndex.mandal_name.ilike(f"%{mandal.strip()}%"))
    if q and q.strip():
        like = f"%{q.strip()}%"
        qry = qry.filter(
            (APVillageIndex.village_name.ilike(like))
            | (APVillageIndex.mandal_name.ilike(like))
        )
    rows = qry.order_by(APVillageIndex.village_name.asc()).limit(limit).all()
    return [
        {
            "id": r.id,
            "village_name": r.village_name,
            "mandal_name": r.mandal_name,
            "district_name": r.district_name,
            "latitude": r.latitude,
            "longitude": r.longitude,
        }
        for r in rows
    ]


@router.get("/geojson/{layer}")
def get_boundary_geojson(layer: str):
    fname = ALLOWED_GEOJSON.get(layer.lower())
    if not fname:
        raise HTTPException(status_code=404, detail=f"Unknown boundary layer. Allowed: {sorted(ALLOWED_GEOJSON)}")
    path = BOUNDARY_DIR / fname
    if not path.exists():
        raise HTTPException(status_code=404, detail=f"GeoJSON file not found: {fname}")
    return FileResponse(path, media_type="application/geo+json")
