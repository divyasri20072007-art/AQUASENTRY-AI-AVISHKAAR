"""Phase 3 AI/ML & Telugu RAG FastAPI router (/api/v3/ai/*)."""

from typing import Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.services.phase3.ml_service import (
    forecast_water_balance,
    get_model_status,
    predict_groundwater_risk,
    recommend_crops,
)
from app.services.phase3.notification_service import get_telecom_status
from app.services.phase3.rag_telugu_service import answer_telugu_rag
from app.services.phase3.scheduler_service import get_scheduler_status
from app.services.phase3.shared_intelligence_service import get_shared_intelligence

router = APIRouter(prefix="/api/v3/ai", tags=["v3 AI / ML & RAG"])


@router.get("/model-status")
def model_status():
    return get_model_status()


@router.get("/shared-intelligence")
def shared_intelligence(district: str = Query(default="Srikakulam"), db: Session = Depends(get_db)):
    """Cross-module synthesis linking AquaWater, AquaGround, and AquaAgri."""
    return get_shared_intelligence(db, district=district)


@router.get("/telecom-status")
def telecom_status():
    """Honest status of SMS, Exotel Telugu voice, and WebSocket notification channels."""
    return get_telecom_status()


@router.get("/scheduler-status")
def scheduler_status():
    """Honest status of the periodic background sync scheduler."""
    return get_scheduler_status()


@router.get("/groundwater-risk")
def groundwater_risk(district: Optional[str] = Query(default=None), db: Session = Depends(get_db)):
    return predict_groundwater_risk(db, district=district)


@router.get("/crop-recommendations")
def crop_recommendations(district: str = Query(default="Srikakulam"), db: Session = Depends(get_db)):
    return recommend_crops(db, district=district)


@router.get("/crop-recommendations-all")
def crop_recommendations_all(db: Session = Depends(get_db)):
    """Return separate crop recommendations for all 26 Andhra Pradesh districts in one call."""
    from app.models.phase2_entities import APDistrict

    districts = db.query(APDistrict).order_by(APDistrict.district_name.asc()).all()
    rows = []
    for d in districts:
        rec = recommend_crops(db, d.district_name)
        top3 = [
            {"crop": c["crop"], "score": c["suitability_score"], "water_req_mm": c["water_req_mm"]}
            for c in rec["recommendations"][:3]
        ]
        rows.append({
            "district": d.district_name,
            "top_crop": top3[0]["crop"] if top3 else "—",
            "top_score": top3[0]["score"] if top3 else None,
            "top_3": top3,
            "soil_moisture_30cm_pct": rec["inputs"].get("soil_moisture_30cm_pct"),
            "groundwater_depth_mbgl": rec["inputs"].get("groundwater_depth_mbgl"),
            "canal_irrigation_pct": rec["inputs"].get("canal_irrigation_pct"),
            "rainfall_30d_mm": rec["inputs"].get("rainfall_30d_mm"),
            "soil_texture": rec["inputs"].get("soil_texture"),
        })
    return {"total_districts": len(rows), "districts": rows}


@router.get("/water-forecast")
def water_forecast(district: str = Query(default="Srikakulam"), db: Session = Depends(get_db)):
    return forecast_water_balance(db, district=district)


class TeluguRAGRequest(BaseModel):
    question: str
    district: str = "Srikakulam"
    language: str = "te"


@router.post("/telugu-rag")
def telugu_rag(body: TeluguRAGRequest, db: Session = Depends(get_db)):
    return answer_telugu_rag(db, question=body.question, district=body.district, language=body.language)
