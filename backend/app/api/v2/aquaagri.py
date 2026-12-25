"""AquaAgri v2 router — backed by real Datasets 05, 14, 17, 21, 22, 23, 24, 25, 26, 27."""

from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.services.phase2.aquaagri_service import get_aquaagri_overview

router = APIRouter(prefix="/api/v2/aquaagri", tags=["v2 AquaAgri"])


@router.get("/overview")
def aquaagri_overview(
    district: Optional[str] = Query(default=None),
    commodity: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    return get_aquaagri_overview(db, district=district, commodity=commodity)
