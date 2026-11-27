"""End-to-end API and core engine test suite for AquaSentry AI."""

import io
import os
from pathlib import Path
import sys

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
sys.path.insert(0, str(BACKEND_DIR))

os.environ["DATABASE_URL"] = f"sqlite:///{(Path(__file__).resolve().parent / 'test_aquasentry.db').as_posix()}"
os.environ["UPLOAD_DIR"] = str(Path(__file__).resolve().parent / "test_uploads")

from app.main import app  # noqa: E402
from app.database.session import Base, engine, SessionLocal  # noqa: E402
from app.services.seed_service import seed_initial_pilot_data  # noqa: E402


@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_pilot_data(db)
    finally:
        db.close()
    yield
    engine.dispose()
    test_db = Path(__file__).resolve().parent / "test_aquasentry.db"
    if test_db.exists():
        test_db.unlink()


client = TestClient(app)


def _make_sample_png_bytes(water_fill: bool = True) -> bytes:
    img = np.full((320, 320, 3), (185, 185, 185), dtype=np.uint8)
    cv2.rectangle(img, (30, 30), (290, 290), (140, 140, 140), -1)
    if water_fill:
        cv2.rectangle(img, (40, 200), (280, 280), (180, 130, 30), -1)
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


def test_health_and_seeded_villages():
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    rv = client.get("/api/villages")
    assert rv.status_code == 200
    villages = rv.json()
    assert len(villages) >= 6
    assert any(v["name"] == "Alikam" and v["location"]["district"] == "Srikakulam" for v in villages)


def test_missing_groundwater_honesty_and_manual_entry():
    villages = client.get("/api/villages").json()
    alikam_id = next(v["id"] for v in villages if v["name"] == "Alikam")

    # Initially no verified groundwater observation exists (not invented!)
    gw = client.get(f"/api/groundwater/{alikam_id}")
    assert gw.status_code == 200
    assert gw.json()["status"] == "NO_VERIFIED_OBSERVATION"

    # Manual measurement entry
    post_r = client.post(
        "/api/groundwater/measurement",
        json={
            "village_id": alikam_id,
            "well_id": "ALK-OW-01",
            "water_level_mbgl": 5.75,
            "observation_date": "2026-10-15",
            "data_source": "Field Tape Measurement",
            "provenance_type": "user_entered",
            "is_simulated": False,
        },
    )
    assert post_r.status_code == 201
    assert post_r.json()["unit"] == "m bgl"

    # Duplicate check returns 409
    dup_r = client.post(
        "/api/groundwater/measurement",
        json={
            "village_id": alikam_id,
            "well_id": "ALK-OW-01",
            "water_level_mbgl": 5.75,
            "observation_date": "2026-10-15",
            "data_source": "Field Tape Measurement",
            "provenance_type": "user_entered",
            "is_simulated": False,
        },
    )
    assert dup_r.status_code == 409


def test_aquavision_validation_and_independent_mode():
    # Reject invalid file extension
    bad_r = client.post(
        "/api/vision/analyze",
        files={"file": ("bad.txt", b"not an image", "text/plain")},
        data={"resource_type": "water_tank"},
    )
    assert bad_r.status_code == 400

    # Reject too-dark unsuitable image honestly
    dark_img = np.zeros((200, 200, 3), dtype=np.uint8)
    _, dark_buf = cv2.imencode(".png", dark_img)
    dark_r = client.post(
        "/api/vision/analyze",
        files={"file": ("dark.png", dark_buf.tobytes(), "image/png")},
        data={"resource_type": "open_well"},
    )
    assert dark_r.status_code == 200
    assert dark_r.json()["visible_water_condition"] == "Unsuitable / Unclear"
    assert dark_r.json()["measurement_confidence"] == "Low"

    # Valid tank image linked to Alikam (village 1)
    villages = client.get("/api/villages").json()
    alikam_id = next(v["id"] for v in villages if v["name"] == "Alikam")

    img1 = _make_sample_png_bytes(water_fill=True)
    r1 = client.post(
        "/api/vision/analyze",
        files={"file": ("tank1.png", img1, "image/png")},
        data={
            "resource_type": "water_tank",
            "village_id": str(alikam_id),
            "observation_date": "2026-11-10",
            "tank_height_m": "4.0",
            "tank_diameter_m": "4.0",
        },
    )
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["is_calibrated"] is True
    assert d1["visible_water_coverage_pct"] > 0

    # Second photo for comparison
    r2 = client.post(
        "/api/vision/analyze",
        files={"file": ("tank2.png", _make_sample_png_bytes(water_fill=False), "image/png")},
        data={
            "resource_type": "water_tank",
            "village_id": str(alikam_id),
            "observation_date": "2026-11-20",
        },
    )
    assert r2.status_code == 200
    cmp_r = client.post(
        "/api/vision/compare",
        json={"baseline_analysis_id": d1["analysis_id"], "followup_analysis_id": r2.json()["analysis_id"]},
    )
    assert cmp_r.status_code == 200
    assert cmp_r.json()["days_between_observations"] == 10

    # AquaExplain works with VISION_ONLY before running prediction
    exp_r = client.get(f"/api/explain/{alikam_id}")
    assert exp_r.status_code == 200
    assert exp_r.json()["mode_status"] == "VISION_ONLY"


def test_demo_scenarios_predict_explain_and_actions():
    # Scenario B: Reduced rainfall and high demand -> High or Critical risk
    demo_b = client.post("/api/demo/load-scenario", json={"scenario": "reduced_rainfall_high_demand"})
    assert demo_b.status_code == 200
    vid_b = demo_b.json()["village_id"]
    assert "SIMULATED DEMONSTRATION DATA" in demo_b.json()["warning"]

    # Run AquaPredict independently (no image uploaded for Demo B)
    pred_r = client.post("/api/prediction/run", json={"village_id": vid_b, "forecast_days": 20})
    assert pred_r.status_code == 200
    pred = pred_r.json()
    assert pred["is_simulated"] is True
    assert pred["is_extended_scenario"] is True
    assert pred["risk_category"] in ("High", "Critical")

    # AquaExplain works in PREDICT_ONLY mode without an image
    exp_b = client.get(f"/api/explain/{vid_b}")
    assert exp_b.status_code == 200
    assert exp_b.json()["mode_status"] == "PREDICT_ONLY"

    # AquaAction budget optimizer
    act_r = client.post(
        "/api/interventions/optimize",
        json={"village_id": vid_b, "available_budget_inr": 25000, "daily_deficit_liters": 36000},
    )
    assert act_r.status_code == 200
    act = act_r.json()
    assert act["total_selected_cost_inr"] <= 25000
    assert len(act["recommended_actions"]) >= 1


def test_csv_import_validation():
    villages = client.get("/api/villages").json()
    kallepalle_id = next(v["id"] for v in villages if v["name"] == "Kallepalle")

    csv_content = (
        "observation_date,well_id,water_level_mbgl,unit,data_source\n"
        "2026-09-01,KLP-OW-02,4.50,m bgl,CGWB Test\n"
        "2026-09-01,KLP-OW-02,4.50,m bgl,CGWB Test\n"
        "invalid-date,KLP-OW-02,5.10,m bgl,CGWB Test\n"
    )
    r = client.post(
        "/api/data/import",
        data={
            "village_id": str(kallepalle_id),
            "dataset_type": "groundwater",
            "data_source": "CGWB Test",
            "provenance_type": "official_observation",
        },
        files={"file": ("gw_test.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")},
    )
    assert r.status_code == 200
    res = r.json()
    assert res["rows_inserted"] == 1
    assert res["rows_skipped_duplicate"] == 1
    assert res["rows_rejected"] == 1


def test_aqualocate_pipeline():
    # 1. Uploading a photo without GPS and without coordinates raises 422 GPS_COORDINATES_REQUIRED
    img_bytes = _make_sample_png_bytes(water_fill=False)
    r_no_gps = client.post(
        "/api/aqualocate/analyze",
        files={"file": ("field_site.png", img_bytes, "image/png")},
    )
    assert r_no_gps.status_code == 422
    assert "GPS_COORDINATES_REQUIRED" in str(r_no_gps.json())

    # 2. Uploading with manual coordinates or map pin succeeds with GeoJSON grid
    r_analyze = client.post(
        "/api/aqualocate/analyze",
        files={"file": ("field_site.png", img_bytes, "image/png")},
        data={
            "latitude": "18.2911",
            "longitude": "83.8410",
            "area_km": "1.0",
            "location_name": "Alikam Field Survey Site",
            "grid_resolution": "10",
        },
    )
    assert r_analyze.status_code == 200
    res = r_analyze.json()
    assert "analysis_id" in res
    analysis_id = res["analysis_id"]
    assert res["overall_potential_category"] in ("Very High", "High", "Moderate", "Low", "Very Low")
    assert res["mean_potential_score"] > 0
    assert len(res["geojson_grid"]["features"]) == 100
    assert res["geological_formation"] is not None

    # 3. GET /api/aqualocate/result/{analysis_id}
    r_get = client.get(f"/api/aqualocate/result/{analysis_id}")
    assert r_get.status_code == 200
    assert r_get.json()["location_name"] == "Alikam Field Survey Site"

    # 4. GET /api/aqualocate/map/{analysis_id}
    r_map = client.get(f"/api/aqualocate/map/{analysis_id}")
    assert r_map.status_code == 200
    map_data = r_map.json()
    assert map_data["center"] == [18.2911, 83.841]
    assert "legend" in map_data
    assert len(map_data["geojson"]["features"]) == 100

    # 5. GET /api/aqualocate/explain/{analysis_id}
    r_exp = client.get(f"/api/aqualocate/explain/{analysis_id}")
    assert r_exp.status_code == 200
    assert len(r_exp.json()["contributing_factors"]) >= 5
    assert len(r_exp.json()["scientific_limitations"]) >= 3

    # 6. POST /api/aqualocate/groundwater-observation
    r_obs = client.post(
        "/api/aqualocate/groundwater-observation",
        json={
            "analysis_id": analysis_id,
            "well_id": "ALK-GW-TEST-01",
            "latitude": 18.292,
            "longitude": 83.842,
            "water_level_mbgl": 5.4,
            "observation_date": "2026-10-25",
            "data_source": "GPS Dip-Meter Field Verification",
        },
    )
    assert r_obs.status_code == 201
    assert r_obs.json()["well_id"] == "ALK-GW-TEST-01"

    # 7. POST /api/aqualocate/import-observations CSV
    csv_obs = (
        "well_id,latitude,longitude,water_level_mbgl,observation_date,data_source\n"
        "ALK-GW-CSV-01,18.293,83.843,4.8,2026-10-20,Field GPS Survey\n"
        "ALK-GW-CSV-01,18.293,83.843,4.8,2026-10-20,Field GPS Survey\n"
    )
    r_csv = client.post(
        "/api/aqualocate/import-observations",
        files={"file": ("obs.csv", io.BytesIO(csv_obs.encode("utf-8")), "text/csv")},
        data={"analysis_id": str(analysis_id)},
    )
    assert r_csv.status_code == 200
    assert r_csv.json()["rows_inserted"] == 1
    assert r_csv.json()["rows_skipped_duplicate"] == 1

    # 8. Unified Intelligence incorporates AquaLocate
    villages = client.get("/api/villages").json()
    alikam_id = next(v["id"] for v in villages if v["name"] == "Alikam")
    r_explain = client.get(f"/api/explain/{alikam_id}")
    assert r_explain.status_code == 200
    exp_data = r_explain.json()
    assert "has_locate" in exp_data
    assert "underground_groundwater_potential" in exp_data["unified_view"]
    assert "cross_corroboration" in exp_data["unified_view"]
    assert "unified_narrative" in exp_data["unified_view"]
    assert "actionable_insights" in exp_data["unified_view"]


def test_external_api_probe_and_data_sources():
    r = client.get("/api/data/sources")
    assert r.status_code == 200
    data = r.json()
    assert "sync_metrics" in data
    assert "sources" in data
    assert "import_history" in data

    rp = client.get("/api/data/test-connection")
    assert rp.status_code == 200
    probes = rp.json()
    assert "open_meteo" in probes
    assert "cgwb_wris" in probes

