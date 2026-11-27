"""AquaAction: Budget-aware preventive intervention recommender.

All default costs and expected water savings are transparently marked as
USER ESTIMATE / PLANNING TEMPLATE unless backed by field quotations or meters.
"""

from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.models.entities import RecommendedIntervention
from app.schemas.api_schemas import InterventionItemInput

STANDARD_INTERVENTION_CATALOG: List[Dict[str, Any]] = [
    {
        "action_name": "Repairing Pipeline & Tank Water Leakage",
        "category": "Leakage Repair",
        "estimated_cost_inr": 12000.0,
        "expected_water_savings_liters_per_day": 6500.0,
        "implementation_days": 4,
        "feasibility": "High",
        "is_user_estimate": True,
        "base_rationale": "Quickest cost-per-liter recovery by eliminating non-revenue distribution losses and leaking tank valves.",
    },
    {
        "action_name": "Improving Water Distribution & Valve Scheduling",
        "category": "Distribution Efficiency",
        "estimated_cost_inr": 8000.0,
        "expected_water_savings_liters_per_day": 4200.0,
        "implementation_days": 3,
        "feasibility": "High",
        "is_user_estimate": True,
        "base_rationale": "Balances tail-end habitation access and reduces overflow losses during peak pumping hours.",
    },
    {
        "action_name": "Reducing Unnecessary Water Consumption (Awareness + Flow Restrictors)",
        "category": "Demand Management",
        "estimated_cost_inr": 5000.0,
        "expected_water_savings_liters_per_day": 3000.0,
        "implementation_days": 5,
        "feasibility": "High",
        "is_user_estimate": True,
        "base_rationale": "Low-cost behavioral & tap-aerator intervention reducing non-essential household/livestock wastage.",
    },
    {
        "action_name": "Rainwater Harvesting & Recharge Pit Desilting",
        "category": "Rainwater Harvesting",
        "estimated_cost_inr": 25000.0,
        "expected_water_savings_liters_per_day": 7500.0,
        "implementation_days": 14,
        "feasibility": "Medium",
        "is_user_estimate": True,
        "base_rationale": "Captures monsoon/post-monsoon runoff around panchayat buildings and recharges shallow open wells.",
    },
    {
        "action_name": "Improving Water Storage (Tank Cleaning, Sealing & Supplementary Tank)",
        "category": "Storage Augmentation",
        "estimated_cost_inr": 45000.0,
        "expected_water_savings_liters_per_day": 9000.0,
        "implementation_days": 18,
        "feasibility": "Medium",
        "is_user_estimate": True,
        "base_rationale": "Expands village buffer capacity from <2 days toward a safer multi-day reserve.",
    },
    {
        "action_name": "Planning Alternative Supply Arrangements (Tanker / Standby Borewell Tie-up)",
        "category": "Contingency Supply",
        "estimated_cost_inr": 30000.0,
        "expected_water_savings_liters_per_day": 12000.0,
        "implementation_days": 2,
        "feasibility": "High",
        "is_user_estimate": True,
        "base_rationale": "Provides immediate emergency buffer when daily supply cannot meet critical drinking needs.",
    },
]

FEASIBILITY_WEIGHT = {"High": 1.15, "Medium": 1.0, "Low": 0.75}


def optimize_interventions(
    db: Session,
    available_budget_inr: float,
    village_id: Optional[int] = None,
    daily_deficit_liters: Optional[float] = None,
    custom_actions: Optional[List[InterventionItemInput]] = None,
    include_standard_catalog: bool = True,
) -> Dict[str, Any]:
    """Rank and select interventions fitting within the available budget."""
    candidates: List[Dict[str, Any]] = []
    if include_standard_catalog:
        candidates.extend([dict(item) for item in STANDARD_INTERVENTION_CATALOG])

    if custom_actions:
        for item in custom_actions:
            candidates.append(
                {
                    "action_name": item.action_name,
                    "category": item.category,
                    "estimated_cost_inr": item.estimated_cost_inr,
                    "expected_water_savings_liters_per_day": item.expected_water_savings_liters_per_day,
                    "implementation_days": item.implementation_days,
                    "feasibility": item.feasibility,
                    "is_user_estimate": item.is_user_estimate,
                    "base_rationale": item.notes or "User-entered custom intervention candidate.",
                }
            )

    # Score by cost-effectiveness adjusted for feasibility & implementation speed
    for c in candidates:
        cost = max(c["estimated_cost_inr"], 1.0)
        savings_per_1k_inr = (c["expected_water_savings_liters_per_day"] / cost) * 1000.0
        f_weight = FEASIBILITY_WEIGHT.get(c["feasibility"], 1.0)
        speed_bonus = 1.1 if c["implementation_days"] <= 7 else 1.0
        c["efficiency_score"] = round(savings_per_1k_inr * f_weight * speed_bonus, 2)
        c["estimate_label"] = (
            "USER ESTIMATE (unverified by quotation/meter)" if c["is_user_estimate"] else "Verified / Quoted"
        )

    ranked = sorted(candidates, key=lambda x: x["efficiency_score"], reverse=True)

    selected: List[Dict[str, Any]] = []
    deferred: List[Dict[str, Any]] = []
    remaining_budget = available_budget_inr

    for item in ranked:
        cost = item["estimated_cost_inr"]
        if cost <= remaining_budget:
            remaining_budget = round(remaining_budget - cost, 2)
            rationale = (
                f"{item['base_rationale']} Selected because it fits within remaining budget "
                f"(₹{cost:,.0f}) with {item['efficiency_score']:.1f} L/day per ₹1,000 efficiency "
                f"and {item['feasibility']} feasibility ({item['implementation_days']}d)."
            )
            entry = {**item, "selected": True, "rationale": rationale}
            selected.append(entry)
        else:
            rationale = (
                f"Exceeds remaining budget of ₹{remaining_budget:,.0f} (requires ₹{cost:,.0f}). "
                f"Consider in next funding tranche."
            )
            entry = {**item, "selected": False, "rationale": rationale}
            deferred.append(entry)

    total_cost = round(sum(s["estimated_cost_inr"] for s in selected), 2)
    total_savings = round(sum(s["expected_water_savings_liters_per_day"] for s in selected), 1)
    deficit_coverage_pct = (
        round(min(100.0, (total_savings / daily_deficit_liters) * 100.0), 1)
        if (daily_deficit_liters and daily_deficit_liters > 0)
        else None
    )

    if village_id is not None:
        db.query(RecommendedIntervention).filter(RecommendedIntervention.village_id == village_id).delete()
        for entry in selected + deferred:
            db.add(
                RecommendedIntervention(
                    village_id=village_id,
                    action_name=entry["action_name"],
                    category=entry["category"],
                    budget_inr=available_budget_inr,
                    estimated_cost_inr=entry["estimated_cost_inr"],
                    expected_water_savings_liters_per_day=entry["expected_water_savings_liters_per_day"],
                    implementation_days=entry["implementation_days"],
                    feasibility=entry["feasibility"],
                    is_user_estimate=entry["is_user_estimate"],
                    selected=entry["selected"],
                    rationale=entry["rationale"],
                )
            )
        db.commit()

    return {
        "village_id": village_id,
        "available_budget_inr": available_budget_inr,
        "total_selected_cost_inr": total_cost,
        "remaining_budget_inr": round(available_budget_inr - total_cost, 2),
        "total_expected_savings_liters_per_day": total_savings,
        "daily_deficit_liters": daily_deficit_liters,
        "deficit_coverage_pct": deficit_coverage_pct,
        "estimate_disclaimer": (
            "Costs and expected water savings are planning/user estimates unless marked as backed by actual quotations or metered measurements."
        ),
        "recommended_actions": selected,
        "deferred_over_budget_actions": deferred,
    }
