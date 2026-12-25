"""AquaWater v2 router — backed by real Datasets 02, 03, 06, 09, 26, 28."""

from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.services.phase2.aquawater_service import get_aquawater_overview

router = APIRouter(prefix="/api/v2/aquawater", tags=["v2 AquaWater"])


@router.get("/overview")
def aquawater_overview(district: Optional[str] = Query(default=None), db: Session = Depends(get_db)):
    return get_aquawater_overview(db, district=district)
