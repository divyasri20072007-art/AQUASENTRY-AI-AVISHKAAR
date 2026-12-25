"""AquaGround v2 router — backed by real Datasets 04, 11, 14, 18, 29."""

from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.services.phase2.aquaground_service import get_aquaground_overview

router = APIRouter(prefix="/api/v2/aquaground", tags=["v2 AquaGround"])


@router.get("/overview")
def aquaground_overview(
    district: Optional[str] = Query(default=None),
    well_limit: int = Query(default=250, ge=10, le=600),
    db: Session = Depends(get_db),
):
    return get_aquaground_overview(db, district=district, well_limit=well_limit)
