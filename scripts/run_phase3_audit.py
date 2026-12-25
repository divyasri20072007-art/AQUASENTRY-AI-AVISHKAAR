"""Run a comprehensive, honest Phase 3 audit against live aquasentry.db and backend services."""

from __future__ import annotations

import json
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / "backend"
sys.path.insert(0, str(BACKEND))

from app.api.portal.complaints import serialize_complaint  # noqa: E402
from app.api.v2.registry import get_district_coverage, get_registry, revalidate_registry  # noqa: E402
from app.database.session import SessionLocal  # noqa: E402
from app.models.entities import WaterComplaint  # noqa: E402
from app.services.phase3.ml_service import get_model_status  # noqa: E402
from app.services.phase3.notification_service import get_telecom_status  # noqa: E402
from app.services.phase3.scheduler_service import get_scheduler_status  # noqa: E402
from app.services.phase3.shared_intelligence_service import get_shared_intelligence  # noqa: E402

DB_PATH = BACKEND / "aquasentry.db"
DATA_DIR = ROOT / "data" / "datasets_01_30"


def main() -> None:
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()

    tables = [r[0] for r in cur.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").fetchall()]
    table_counts = {}
    for t in tables:
        if t.startswith("sqlite_"):
            continue
        table_counts[t] = cur.execute(f"SELECT COUNT(*) FROM \"{t}\"").fetchone()[0]

    # Spatial / coordinate checks
    coord_checks = {}
    if "p2_cgwb_wells" in table_counts:
        total = table_counts["p2_cgwb_wells"]
        out_of_ap = cur.execute(
            "SELECT COUNT(*) FROM p2_cgwb_wells WHERE latitude IS NULL OR longitude IS NULL OR latitude < 12 OR latitude > 20 OR longitude < 76 OR longitude > 86"
        ).fetchone()[0]
        dup_wells = cur.execute(
            "SELECT COUNT(*) FROM (SELECT well_id, COUNT(*) c FROM p2_cgwb_wells GROUP BY well_id HAVING c > 1)"
        ).fetchone()[0]
        null_depth = cur.execute("SELECT COUNT(*) FROM p2_cgwb_wells WHERE water_level_mbgl IS NULL").fetchone()[0]
        coord_checks["p2_cgwb_wells"] = {"total": total, "out_of_ap_or_null": out_of_ap, "dup_well_ids": dup_wells, "null_depth": null_depth}

    if "p2_ap_villages" in table_counts:
        total = table_counts["p2_ap_villages"]
        dist_cnt = cur.execute("SELECT COUNT(DISTINCT district_name) FROM p2_ap_villages").fetchone()[0]
        mandal_cnt = cur.execute("SELECT COUNT(DISTINCT district_name || '|' || mandal_name) FROM p2_ap_villages").fetchone()[0]
        coord_checks["p2_ap_villages"] = {"total": total, "distinct_districts": dist_cnt, "distinct_mandals": mandal_cnt}

    if "p2_raster_layers" in table_counts:
        crs_rows = cur.execute("SELECT COALESCE(crs, 'UNKNOWN'), COUNT(*) FROM p2_raster_layers GROUP BY crs").fetchall()
        ds_rows = cur.execute("SELECT dataset_id, COUNT(*) FROM p2_raster_layers GROUP BY dataset_id ORDER BY dataset_id").fetchall()
        coord_checks["p2_raster_layers"] = {
            "total": table_counts["p2_raster_layers"],
            "by_crs": {k: v for k, v in crs_rows},
            "by_dataset": {k: v for k, v in ds_rows},
        }

    # Market prices missing / dup check
    if "p2_market_prices" in table_counts:
        null_modal = cur.execute("SELECT COUNT(*) FROM p2_market_prices WHERE modal_price IS NULL").fetchone()[0]
        dist_mkt = cur.execute("SELECT COUNT(DISTINCT district) FROM p2_market_prices").fetchone()[0]
        min_d, max_d = cur.execute("SELECT MIN(arrival_date), MAX(arrival_date) FROM p2_market_prices").fetchone()
        coord_checks["p2_market_prices"] = {
            "total": table_counts["p2_market_prices"],
            "null_modal_price": null_modal,
            "distinct_districts": dist_mkt,
            "date_min": min_d,
            "date_max": max_d,
        }

    # Check schema of key p2 tables
    schemas = {}
    for t in [x for x in tables if x.startswith("p2_")]:
        cols = cur.execute(f"PRAGMA table_info(\"{t}\")").fetchall()
        schemas[t] = [{"name": c[1], "type": c[2], "pk": bool(c[5])} for c in cols]

    conn.close()

    # Check raw folders count
    disk_folders = sorted([p.name for p in DATA_DIR.iterdir() if p.is_dir()]) if DATA_DIR.exists() else []

    # Direct synchronous FastAPI service checks (works inside Windows sandbox)
    db = SessionLocal()
    try:
        reg = get_registry(status=None, module=None, db=db)
        cov = get_district_coverage(db=db)
        reval = revalidate_registry(db=db)
        sh_skl = get_shared_intelligence(db, "Srikakulam")
        sh_kdp = get_shared_intelligence(db, "YSR Kadapa")
        sh_gtr = get_shared_intelligence(db, "Guntur")
        sample_cmp = db.query(WaterComplaint).first()
        cmp_check = serialize_complaint(sample_cmp, "Sample") if sample_cmp else None
    finally:
        db.close()

    snapshot = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "database_path": str(DB_PATH),
        "database_size_mb": round(DB_PATH.stat().st_size / (1024 * 1024), 2) if DB_PATH.exists() else 0,
        "disk_folders_count": len(disk_folders),
        "disk_folders": disk_folders,
        "table_counts": table_counts,
        "quality_checks": coord_checks,
        "registry_summary": {
            "total_datasets": reg["total_datasets"],
            "available_count": reg["available_count"],
            "partial_count": reg["partial_count"],
            "missing_count": reg["missing_count"],
            "imported_datasets": reg["imported_datasets"],
            "total_records_imported": reg["total_records_imported"],
        },
        "datasets": reg["datasets"],
        "revalidation_result": reval,
        "district_coverage_summary": {
            "total_districts": cov["total_districts"],
            "note": cov["fully_covered_note"],
            "min_coverage_pct": min(d["coverage_pct"] for d in cov["districts"]) if cov["districts"] else 0,
            "max_coverage_pct": max(d["coverage_pct"] for d in cov["districts"]) if cov["districts"] else 0,
            "districts": cov["districts"],
        },
        "shared_intelligence_checks": {
            "Srikakulam": {"insights": len(sh_skl["cross_module_insights"]), "missing": len(sh_skl["missing_inputs"]), "sample_modules": sh_skl["modules"]},
            "YSR Kadapa": {"insights": len(sh_kdp["cross_module_insights"]), "missing": len(sh_kdp["missing_inputs"]), "sample_modules": sh_kdp["modules"]},
            "Guntur": {"insights": len(sh_gtr["cross_module_insights"]), "missing": len(sh_gtr["missing_inputs"]), "sample_modules": sh_gtr["modules"]},
        },
        "telecom_status": get_telecom_status(),
        "scheduler_status": get_scheduler_status(),
        "ml_model_status": get_model_status(),
        "complaint_sla_sample_ok": (cmp_check is None) or ("is_overdue" in cmp_check and "responsible_department" in cmp_check),
        "p2_schemas": schemas,
    }

    out_path = ROOT / "docs" / "phase3_audit_snapshot.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(snapshot, indent=2), encoding="utf-8")

    print(f"OK! Snapshot written to {out_path}")
    print(f"DB Size: {snapshot['database_size_mb']} MB | Tables: {len(table_counts)} | Total p2 rows: {sum(v for k, v in table_counts.items() if k.startswith('p2_'))}")
    print(f"Registry: {reg['available_count']} AVAILABLE, {reg['partial_count']} PARTIAL, {reg['missing_count']} MISSING | Revalidation: {reval}")
    print(f"District coverage: {cov['total_districts']} districts ({snapshot['district_coverage_summary']['min_coverage_pct']}% - {snapshot['district_coverage_summary']['max_coverage_pct']}%)")
    print(f"Shared Intelligence checks: SKL={len(sh_skl['cross_module_insights'])} insights, KDP={len(sh_kdp['cross_module_insights'])} insights, GTR={len(sh_gtr['cross_module_insights'])} insights")
    print(f"Telecom status: exotel={snapshot['telecom_status']['exotel_voice']['status']} | sms={snapshot['telecom_status']['sms_alerts']['status']}")
    print(f"ML model ready: {snapshot['ml_model_status'].get('ready')}")


if __name__ == "__main__":
    main()
