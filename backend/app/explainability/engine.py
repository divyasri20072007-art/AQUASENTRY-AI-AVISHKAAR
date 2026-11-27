"""AquaExplain: Unified Water Intelligence combining AquaVision + AquaPredict independently.

Rules enforced:
- Both modes remain 100% independent.
- If only AquaVision exists, show image insights without demanding data prediction.
- If only AquaPredict exists, show shortage prediction without demanding an image.
- If both exist, synthesize insights side-by-side without merging unrelated metrics into a fake score.
"""

from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.models.entities import (
    AquaLocateAnalysis,
    ImageAnalysisResult,
    Prediction,
    RecommendedIntervention,
    RiskAssessment,
    UploadedImage,
    Village,
)
from app.services.groundwater_service import compute_groundwater_summary


def build_unified_intelligence(db: Session, village: Village) -> Dict[str, Any]:
    """Assemble AquaExplain synthesis from independent AquaVision and AquaPredict results."""
    latest_vision: Optional[ImageAnalysisResult] = (
        db.query(ImageAnalysisResult)
        .filter(ImageAnalysisResult.village_id == village.id)
        .order_by(ImageAnalysisResult.created_at.desc(), ImageAnalysisResult.id.desc())
        .first()
    )
    latest_img: Optional[UploadedImage] = None
    if latest_vision:
        latest_img = db.query(UploadedImage).filter(UploadedImage.id == latest_vision.image_id).first()

    latest_pred: Optional[Prediction] = (
        db.query(Prediction)
        .filter(Prediction.village_id == village.id)
        .order_by(Prediction.prediction_date.desc(), Prediction.id.desc())
        .first()
    )
    latest_risk: Optional[RiskAssessment] = (
        db.query(RiskAssessment)
        .filter(RiskAssessment.village_id == village.id)
        .order_by(RiskAssessment.created_at.desc(), RiskAssessment.id.desc())
        .first()
    )
    gw_summary = compute_groundwater_summary(db, village, include_simulated=True)

    saved_interventions = (
        db.query(RecommendedIntervention)
        .filter(RecommendedIntervention.village_id == village.id, RecommendedIntervention.selected.is_(True))
        .order_by(RecommendedIntervention.created_at.desc())
        .limit(5)
        .all()
    )

    latest_locate: Optional[AquaLocateAnalysis] = (
        db.query(AquaLocateAnalysis)
        .filter(AquaLocateAnalysis.village_id == village.id)
        .order_by(AquaLocateAnalysis.created_at.desc(), AquaLocateAnalysis.id.desc())
        .first()
    )

    has_vision = latest_vision is not None
    has_predict = latest_pred is not None
    has_locate = latest_locate is not None

    if has_vision and has_predict and has_locate:
        mode_status = "TRI_STREAM_UNIFIED"
    elif has_vision and has_predict:
        mode_status = "DUAL_MODE_UNIFIED"
    elif has_locate and has_predict:
        mode_status = "HYDRO_PREDICT_UNIFIED"
    elif has_locate and has_vision:
        mode_status = "SURFACE_AQUIFER_UNIFIED"
    elif has_locate:
        mode_status = "AQUALOCATE_ACTIVE"
    elif has_vision:
        mode_status = "VISION_ONLY"
    elif has_predict:
        mode_status = "PREDICT_ONLY"
    else:
        mode_status = "NO_ANALYSIS_YET"

    vision_block = None
    if latest_vision:
        vision_block = {
            "analysis_id": latest_vision.id,
            "resource_type": latest_vision.resource_type,
            "resource_label": latest_vision.resource_label,
            "visible_water_condition": latest_vision.visible_water_condition,
            "visible_water_coverage_pct": latest_vision.visible_water_coverage_pct,
            "estimated_level_pct": latest_vision.estimated_level_pct,
            "is_calibrated": latest_vision.is_calibrated,
            "measurement_confidence": latest_vision.measurement_confidence,
            "observation_date": latest_vision.observation_date.isoformat(),
            "explanation": latest_vision.explanation,
            "limitations": latest_vision.limitations,
            "annotated_url": f"/uploads/{Path(latest_img.annotated_path).name}" if (latest_img and latest_img.annotated_path) else None,
        }

    predict_block = None
    if latest_pred:
        predict_block = {
            "prediction_id": latest_pred.id,
            "prediction_date": latest_pred.prediction_date.isoformat(),
            "forecast_horizon_days": latest_pred.forecast_horizon_days,
            "is_extended_scenario": latest_pred.is_extended_scenario,
            "risk_category": latest_pred.risk_category,
            "heuristic_risk_score": latest_pred.heuristic_risk_score,
            "supply_demand_gap_liters_per_day": latest_pred.supply_demand_gap_liters_per_day,
            "storage_days_remaining": latest_pred.storage_days_remaining,
            "rainfall_recent_mm": latest_pred.rainfall_recent_mm,
            "rainfall_forecast_mm": latest_pred.rainfall_forecast_mm,
            "rainfall_anomaly_pct": latest_pred.rainfall_anomaly_pct,
            "groundwater_latest_mbgl": latest_pred.groundwater_latest_mbgl,
            "groundwater_trend_mbgl_change": latest_pred.groundwater_trend_mbgl_change,
            "data_confidence": latest_pred.data_confidence,
            "missing_data": latest_pred.missing_data,
            "contributing_factors": latest_risk.contributing_factors if latest_risk else [],
            "is_simulated": latest_pred.is_simulated,
        }

    locate_block = None
    if latest_locate:
        wells_count = len(latest_locate.nearby_verified_wells or [])
        locate_block = {
            "analysis_id": latest_locate.id,
            "overall_potential_category": latest_locate.overall_potential_category,
            "dominant_category": latest_locate.overall_potential_category,
            "mean_potential_score": round(latest_locate.mean_potential_score, 1),
            "average_score": round(latest_locate.mean_potential_score, 1),
            "high_potential_area_pct": round(latest_locate.high_potential_area_pct, 1),
            "geological_formation": latest_locate.geological_formation,
            "primary_groundwater_zone": latest_locate.geological_formation,
            "dominant_soil": latest_locate.dominant_soil,
            "area_km": latest_locate.area_km,
            "location_name": latest_locate.location_name,
            "scientific_summary": f"GIS AHP Multi-Criteria evaluation indicates {latest_locate.overall_potential_category} potential ({latest_locate.mean_potential_score:.1f}/100) across {latest_locate.area_km} km² in {latest_locate.geological_formation}.",
            "verified_wells_count": wells_count,
            "contributing_factors": latest_locate.contributing_factors,
            "created_at": latest_locate.created_at.isoformat(),
        }

    # Build narrative synthesis without fusing unrelated metrics into a bogus score
    main_risk_factors: List[str] = []
    recommended_actions: List[str] = []
    synthesis_notes: List[str] = []

    if latest_locate:
        synthesis_notes.append(
            f"AquaLocate AI indicates {latest_locate.overall_potential_category.upper()} underground groundwater potential "
            f"({latest_locate.mean_potential_score}/100) across {latest_locate.area_km} km² survey zone in {latest_locate.geological_formation}."
        )

    if has_vision and latest_vision:
        if latest_vision.visible_water_condition == "Low":
            main_risk_factors.append(
                f"AquaVision observed LOW visible water condition in {latest_vision.resource_label or latest_vision.resource_type} on {latest_vision.observation_date.isoformat()}."
            )
            recommended_actions.append("Inspect this local storage/well structure for leakage, siltation, or refill scheduling.")
        elif latest_vision.visible_water_condition == "Unsuitable / Unclear":
            synthesis_notes.append("Latest uploaded photo was unsuitable/unclear; rely on field gauge or re-upload a clear daytime photo.")
        else:
            synthesis_notes.append(
                f"AquaVision observed {latest_vision.visible_water_condition.upper()} visible surface water on {latest_vision.observation_date.isoformat()} (note: local visual state does not guarantee village-wide groundwater reserves)."
            )

    if has_predict and latest_pred:
        if latest_risk:
            for f in latest_risk.contributing_factors:
                if f.get("impact", "").startswith(("High", "Moderate")):
                    main_risk_factors.append(f"{f['factor']}: {f['detail']}")
        if latest_pred.risk_category in ("High", "Critical"):
            recommended_actions.extend(
                [
                    "Prioritize pipeline leak repair and equitable valve distribution scheduling.",
                    "Arrange contingency water supply / tanker routing if storage buffer is below 5 days.",
                ]
            )
        elif latest_pred.risk_category == "Moderate":
            recommended_actions.append("Initiate conservation outreach and rooftop/check-dam rainwater harvesting prep.")
        else:
            recommended_actions.append("Maintain routine weekly groundwater & storage logging.")

    # Cross-modal corroboration & synthesis logic
    cross_corroboration = "STANDALONE"
    divergence_explanation: Optional[str] = None
    unified_narrative = ""

    if has_vision and has_predict and latest_vision and latest_pred:
        vis_cond = latest_vision.visible_water_condition
        pred_risk = latest_pred.risk_category
        if vis_cond == "Low" and pred_risk in ("High", "Critical"):
            cross_corroboration = "CORROBORATING"
            unified_narrative = (
                f"Strong dual-stream convergence: Physical surface observation ({vis_cond} visible water in {latest_vision.resource_label or latest_vision.resource_type}) "
                f"corroborates the hydro-meteorological deficit ({pred_risk} shortage risk with score {latest_pred.heuristic_risk_score}/100). "
                "Immediate village-level preventive intervention is warranted."
            )
            synthesis_notes.append(
                f"Cross-mode corroboration: Both local visual inspection (Low visible water) and village water-balance data ({pred_risk} risk) indicate immediate water stress."
            )
        elif vis_cond in ("High", "Adequate", "Normal") and pred_risk in ("Low", "Adequate"):
            cross_corroboration = "CORROBORATING"
            unified_narrative = (
                f"Dual-stream confirmation of adequate water availability: Both local visual inspection ({vis_cond} storage) "
                f"and hydro-meteorological projections ({pred_risk} shortage risk) confirm sufficient seasonal buffer."
            )
            synthesis_notes.append("Dual-stream confirmation: Visual storage and water-balance projections both indicate adequate buffer.")
        elif vis_cond in ("High", "Adequate", "Normal") and pred_risk in ("High", "Critical"):
            cross_corroboration = "DIVERGENT"
            divergence_explanation = (
                "The photographed surface storage structure currently shows visible water, yet the village-wide water-balance model "
                "detects a high deficit or depleted aquifer. A single full tank cannot prevent a broader community water shortage."
            )
            unified_narrative = (
                f"Cross-modal divergence detected: While the photographed {latest_vision.resource_type} appears {vis_cond}, "
                f"the village-wide water balance indicates {pred_risk} shortage risk ({latest_pred.forecast_horizon_days}-day forecast). "
                "Local surface availability is masking a village-scale aquifer or supply deficit."
            )
            synthesis_notes.append(
                "Cross-mode divergence: The inspected tank/well currently looks full, yet village-level demand exceeds supply or groundwater is declining. Do not let a single full tank mask a broader village supply-demand gap."
            )
        elif vis_cond == "Low" and pred_risk in ("Low", "Adequate"):
            cross_corroboration = "DIVERGENT"
            divergence_explanation = (
                "The photographed resource appears low, while village-wide supply, rainfall, and aquifer reserves are adequate. "
                "This indicates a localized structural problem (e.g. inlet pipe clogging, silt accumulation, or structure crack) rather than village drought."
            )
            unified_narrative = (
                f"Localized divergence detected: The inspected {latest_vision.resource_type} is at low capacity, "
                f"yet the overall village water balance is {pred_risk} risk. Address localized intake and pipe maintenance."
            )
            synthesis_notes.append(
                "Cross-mode divergence: The photographed resource appears low, while village-wide supply and rainfall are adequate—check if this specific tank/well has a localized inlet blockage or leak."
            )
        else:
            cross_corroboration = "CORROBORATING"
            unified_narrative = (
                f"Multi-stream assessment indicates {vis_cond} visual conditions alongside {pred_risk} village shortage risk."
            )
    elif has_predict and latest_pred:
        cross_corroboration = "SINGLE_MODE"
        unified_narrative = (
            f"AquaPredict hydro-meteorological projection indicates {latest_pred.risk_category} shortage risk "
            f"(Score: {latest_pred.heuristic_risk_score}/100) across a {latest_pred.forecast_horizon_days}-day horizon. "
            "Upload an AquaVision surface photo to enable dual-stream cross-corroboration."
        )
    elif has_vision and latest_vision:
        cross_corroboration = "SINGLE_MODE"
        unified_narrative = (
            f"AquaVision visual analysis recorded {latest_vision.visible_water_condition} surface water condition "
            f"for {latest_vision.resource_label or latest_vision.resource_type} (observed on {latest_vision.observation_date.isoformat()}). "
            "Run AquaPredict to compute the village-wide hydro-meteorological forecast."
        )
    elif has_locate and latest_locate:
        cross_corroboration = "SINGLE_MODE"
        unified_narrative = (
            f"AquaLocate AI groundwater potential survey indicates {latest_locate.overall_potential_category.upper()} potential "
            f"({latest_locate.mean_potential_score}/100) across {latest_locate.area_km} km² in {latest_locate.geological_formation}. "
            "Run AquaPredict or upload an AquaVision surface photo to complete village intelligence."
        )
    else:
        cross_corroboration = "STANDALONE"
        unified_narrative = (
            "No active analysis recorded for this village yet. "
            "Upload a water resource photograph in AquaVision, run an AquaPredict forecast, or conduct an AquaLocate underground survey."
        )

    if saved_interventions:
        recommended_actions = [
            f"{a.action_name} (Est. Cost: ₹{a.estimated_cost_inr:,.0f}, Est. Savings: {a.expected_water_savings_liters_per_day:,.0f} L/day — {'User Estimate' if a.is_user_estimate else 'Verified'})"
            for a in saved_interventions
        ]
    elif not recommended_actions:
        recommended_actions = [
            "Maintain weekly water logging of Panchayat borewells and overhead tanks.",
            "Inspect distribution valves and community taps for leakages.",
            "Promote household rainwater harvesting and recharge pit preparation.",
        ]

    is_simulated = bool((latest_pred and latest_pred.is_simulated) or gw_summary.get("contains_simulated_data"))
    now_iso = datetime.now(timezone.utc).isoformat()

    return {
        "village_id": village.id,
        "village_name": village.name,
        "mode_status": mode_status,
        "has_vision": has_vision,
        "has_predict": has_predict,
        "has_locate": has_locate,
        "independence_notice": (
            "AquaVision, AquaPredict, and AquaLocate operate independently and are never combined into an artificial single number."
        ),
        "is_simulated": is_simulated,
        "simulated_warning": "SIMULATED DEMONSTRATION DATA – NOT A REAL OBSERVATION" if is_simulated else None,
        "vision_summary": vision_block,
        "prediction_summary": predict_block,
        "locate_summary": locate_block,
        "groundwater_summary": {
            "status": gw_summary["status"],
            "trend_direction": gw_summary["trend_direction"],
            "latest_observation": gw_summary["latest_observation"],
            "days_since_latest": gw_summary["days_since_latest"],
        },
        "unified_view": {
            "cross_corroboration": cross_corroboration,
            "unified_narrative": unified_narrative,
            "divergence_explanation": divergence_explanation,
            "actionable_insights": recommended_actions,
            "synthesized_at": now_iso,
            "current_visible_water_condition": latest_vision.visible_water_condition if latest_vision else "Not assessed (optional)",
            "underground_groundwater_potential": latest_locate.overall_potential_category if latest_locate else "Not analyzed yet (optional)",
            "groundwater_potential_score": latest_locate.mean_potential_score if latest_locate else None,
            "groundwater_observation_trend": gw_summary["trend_direction"],
            "predicted_shortage_risk": latest_pred.risk_category if latest_pred else "Not run yet (optional)",
            "heuristic_risk_score": latest_pred.heuristic_risk_score if latest_pred else None,
            "data_confidence": latest_pred.data_confidence if latest_pred else (latest_vision.measurement_confidence if latest_vision else "N/A"),
            "main_risk_factors": main_risk_factors,
            "synthesis_notes": synthesis_notes,
            "recommended_preventive_actions": recommended_actions,
        },
    }
