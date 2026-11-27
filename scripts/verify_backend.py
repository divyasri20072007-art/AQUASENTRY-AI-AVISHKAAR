"""Direct verification script for AquaSentry AI backend APIs."""

import io
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
sys.path.insert(0, str(BACKEND_DIR))

import cv2
import numpy as np
from fastapi.testclient import TestClient

from app.main import app
from app.database.session import SessionLocal, init_db
from app.services.seed_service import seed_initial_pilot_data

def run_checks():
    print("1. Initializing DB and seed pilot data...")
    init_db()
    db = SessionLocal()
    seed_initial_pilot_data(db)
    db.close()

    print("2. Testing FastAPI TestClient endpoints...")
    client = TestClient(app)

    # Health
    r = client.get("/api/health")
    assert r.status_code == 200, r.text
    print(" -> /api/health OK:", r.json())

    # Villages
    r = client.get("/api/villages")
    assert r.status_code == 200, r.text
    villages = r.json()
    print(f" -> /api/villages OK: Found {len(villages)} villages")
    alikam = next(v for v in villages if v["name"] == "Alikam")

    # Groundwater check
    r = client.get(f"/api/groundwater/{alikam['id']}")
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "NO_VERIFIED_OBSERVATION"
    print(" -> /api/groundwater honesty check OK (no invented data)")

    # AquaVision
    img = np.full((320, 320, 3), (180, 180, 180), dtype=np.uint8)
    cv2.rectangle(img, (30, 30), (290, 290), (140, 140, 140), -1)
    cv2.rectangle(img, (40, 200), (280, 280), (180, 130, 30), -1)
    _, buf = cv2.imencode(".png", img)

    r = client.post(
        "/api/vision/analyze",
        files={"file": ("tank.png", buf.tobytes(), "image/png")},
        data={
            "resource_type": "water_tank",
            "village_id": str(alikam["id"]),
            "tank_height_m": "4.0",
            "tank_diameter_m": "4.0",
        },
    )
    assert r.status_code == 200, r.text
    v_res = r.json()
    print(f" -> /api/vision/analyze OK: condition={v_res['visible_water_condition']}, coverage={v_res['visible_water_coverage_pct']}%")

    # Demo Scenario B: Reduced Rainfall & High Demand
    r = client.post("/api/demo/load-scenario", json={"scenario": "reduced_rainfall_high_demand"})
    assert r.status_code == 200, r.text
    demo_vid = r.json()["village_id"]
    print(" -> /api/demo/load-scenario OK:", demo_vid)

    # AquaPredict on demo scenario (offline safe)
    r = client.post("/api/prediction/run", json={"village_id": demo_vid, "forecast_days": 14, "use_cached_weather_if_offline": True})
    assert r.status_code == 200, r.text
    pred = r.json()
    print(f" -> /api/prediction/run OK: risk={pred['risk_category']}, score={pred['heuristic_risk_score']}, is_simulated={pred['is_simulated']}")

    # AquaExplain
    r = client.get(f"/api/explain/{demo_vid}")
    assert r.status_code == 200, r.text
    exp = r.json()
    print(f" -> /api/explain OK: status={exp['mode_status']}")

    # AquaAction Optimizer
    r = client.post(
        "/api/interventions/optimize",
        json={"village_id": demo_vid, "available_budget_inr": 30000, "daily_deficit_liters": 36000},
    )
    assert r.status_code == 200, r.text
    act = r.json()
    print(f" -> /api/interventions/optimize OK: recommended {len(act['recommended_actions'])} actions within budget (cost=Rs.{act['total_selected_cost_inr']})")

    # Dashboard endpoint
    r = client.get(f"/api/dashboard/{demo_vid}")
    assert r.status_code == 200, r.text
    print(" -> /api/dashboard OK: full payload aggregated successfully")

    print("\nALL BACKEND API & LOGIC CHECKS PASSED SUCCESSFULLY!")

if __name__ == "__main__":
    run_checks()
