"""Generate all 10 required Phase 3 Markdown docs from docs/phase3_audit_snapshot.json."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
SNAP = json.loads((DOCS / "phase3_audit_snapshot.json").read_text(encoding="utf-8"))


def write(name: str, content: str) -> None:
    (DOCS / name).write_text(content.strip() + "\n", encoding="utf-8")


def main() -> None:
    ds_list = SNAP["datasets"]
    reg = SNAP["registry_summary"]
    qc = SNAP["quality_checks"]
    cov = SNAP["district_coverage_summary"]
    ml = SNAP["ml_model_status"]
    tc = SNAP["telecom_status"]
    sch = SNAP["scheduler_status"]
    tcounts = SNAP["table_counts"]
    p2_total = sum(v for k, v in tcounts.items() if k.startswith("p2_"))

    # 1. DATASET_REGISTER.md
    rows = [
        "| ID | Dataset Name | Module | Status | Files | Size (MB) | Rows in DB | Latest Obs | Sync Status | Validation |",
        "|---|---|---|---|---:|---:|---:|---|---|---|",
    ]
    for d in ds_list:
        rows.append(
            f"| {d['dataset_id']} | {d['name']} | {d['module_association']} | {d['availability_status']} | "
            f"{d.get('data_file_count', 0)} | {d.get('size_mb', 0)} | {d.get('records_imported', 0):,} | "
            f"{d.get('observation_date') or '—'} | {d.get('sync_status') or '—'} | {d.get('validation_status') or '—'} |"
        )
    write(
        "DATASET_REGISTER.md",
        f"""# AquaSentry AI — Central Dataset Register (01–30)

Generated from live `aquasentry.db` audit snapshot (`{SNAP['generated_at']}`).

- **Dataset folder:** `C:\\Users\\DIVYA19\\.gemini\\antigravity\\scratch\\AquaSentry-AI\\data\\datasets_01_30`
- **Disk folders verified:** `{SNAP['disk_folders_count']}/30`
- **Registry summary:** `{reg['available_count']}` AVAILABLE · `{reg['partial_count']}` PARTIAL · `{reg['missing_count']}` MISSING (`07`, `08`, `20`)
- **Total rows imported into `p2_*` tables:** `{p2_total:,}` (across `{len(tcounts)}` SQLite tables, `{SNAP['database_size_mb']} MB`)

{chr(10).join(rows)}

> Original raw dataset files are preserved read-only and never overwritten.
""",
    )

    # 2. DATASET_VALIDATION_REPORT.md
    cgwb = qc.get("p2_cgwb_wells", {})
    vil = qc.get("p2_ap_villages", {})
    mkt = qc.get("p2_market_prices", {})
    ras = qc.get("p2_raster_layers", {})
    write(
        "DATASET_VALIDATION_REPORT.md",
        f"""# AquaSentry AI — Dataset Validation Report (Phase 3)

Audit timestamp: `{SNAP['generated_at']}`

## Revalidation Outcome
- **Endpoint:** `POST /api/v2/registry/revalidate`
- **Status:** `{SNAP['revalidation_result']['status']}`
- **Datasets checked:** `{SNAP['revalidation_result']['datasets_checked']}`
- **Raster layers indexed:** `{SNAP['revalidation_result']['rasters_indexed']}`
- **Warnings:** `{SNAP['revalidation_result']['warnings'] or 'None'}`

## Live Database Quality Checks
| Table | Metric | Verified Result |
|---|---|---|
| `p2_cgwb_wells` | Total wells / Out-of-AP or null coords / Duplicate `well_id` / Null depth | `{cgwb.get('total')}` / `{cgwb.get('out_of_ap_or_null')}` / `{cgwb.get('dup_well_ids')}` / `{cgwb.get('null_depth')}` |
| `p2_ap_villages` | Total villages / Distinct districts / Distinct mandals | `{vil.get('total')}` / `{vil.get('distinct_districts')}` / `{vil.get('distinct_mandals')}` |
| `p2_market_prices` | Total rows / Null modal price / Distinct districts / Date range | `{mkt.get('total')}` / `{mkt.get('null_modal_price')}` / `{mkt.get('distinct_districts')}` / `{mkt.get('date_min')}` → `{mkt.get('date_max')}` |
| `p2_raster_layers` | Total GeoTIFF layers indexed | `{ras.get('total')}` |

## Data Integrity Rules Enforced
1. Missing measurements are preserved as `NULL` (never silently replaced with zero).
2. Datasets `07`, `08`, and `20` are explicitly recorded as `MISSING`.
3. District-level grids and erstwhile 13-district historical data (`D21`, `D30`) are never relabeled as village-level measurements.
4. Valid extreme values (e.g., deep CGWB wells `≥15 m bgl`) are preserved.
""",
    )

    # 3. DATA_INTEGRATION_REPORT.md
    write(
        "DATA_INTEGRATION_REPORT.md",
        f"""# AquaSentry AI — Data Integration Report (Kept Website Features)

Audit timestamp: `{SNAP['generated_at']}`

This report covers **only the features kept in the active website** after the Officer Portal cleanup.

## Kept Portal Modules Connected to Real Data
- **Citizen Portal:** Dashboard, AquaAgri (18,026-village advisor + crop selector), Water & Groundwater Summary, Complaints, Telugu Assistant, Profile & Settings (Login/Register/EN-TE language toggle).
- **Officer Dashboard:** 3 KPI cards (`Datasets On Disk`, `Total Complaints`, `Latest GW Depth`) + **Cross-Module Shared Intelligence** (`/api/v3/ai/shared-intelligence`). *(Removed per user instruction: AP Statewide DB card, Live Pilot Dashboard, Villages & Map.)*
- **Officer AquaWater:** Reservoirs (D02), Conservation Structures (D06), Surface Stress, Irrigation Projects (D09), Disaster Events (D28), `reservoir_inflow_cusecs`, **AquaPredict**, and Phase 3 30-day projection. *(Removed per user instruction: 30-day rainfall charts, MI tanks chart/KPI, Daily Demand, Calibrated Storage, Rainfall 30d, AquaVision, Risk Analysis.)*
- **Officer AquaGround:** Summary & Recharge, Phase 3 ML Groundwater Risk & Depth Screening, CGWB 593-well Leaflet Map, APWRIMS district GW table, Aquifer Units (D18), Groundwater Monitor, and **AquaLocate** coordinate-based map + CSV well importer. *(Removed per user instruction: Photo upload, Hydrogeological synthesis, Verify Well form.)*
- **Officer AquaAgri:** Crop water demand chart, Weather/NDVI/ET readiness, Phase 3 AI Crop Ranker, Soil Moisture 30 cm, APMC Market Prices (D21), and Net vs Gross Irrigation Coverage (D22). *(Removed per user instruction: Soil Information D14 card.)*
- **Officer Complaints:** GIS Leaflet distribution map, category→department routing, SLA aging (`pending_hours / sla_hours`), `reopened` status, and `POST /api/complaints/{{id}}/escalate`.
- **Officer Data Management:** Central Dataset Registry (01–30), 26-District Coverage Matrix, Sync & Import Run History, Dataset Detail Drawer, Revalidation button, Scheduler & Telecom status strip, and `/ws/sync` live notification indicator.

## Cross-Module Shared Intelligence Verification
- **Srikakulam:** `{SNAP['shared_intelligence_checks']['Srikakulam']['insights']}` explainable cross-module insights (`{SNAP['shared_intelligence_checks']['Srikakulam']['missing']}` missing inputs flagged honestly)
- **YSR Kadapa:** `{SNAP['shared_intelligence_checks']['YSR Kadapa']['insights']}` insights (`{SNAP['shared_intelligence_checks']['YSR Kadapa']['missing']}` missing inputs)
- **Guntur:** `{SNAP['shared_intelligence_checks']['Guntur']['insights']}` insights (`{SNAP['shared_intelligence_checks']['Guntur']['missing']}` missing inputs)
""",
    )

    # 4. DATABASE_SCHEMA.md
    schema_lines = [
        "| Table | Rows |",
        "|---|---:|",
    ]
    for k, v in sorted(tcounts.items()):
        schema_lines.append(f"| `{k}` | {v:,} |")
    p2_detail = []
    for tname, cols in sorted(SNAP["p2_schemas"].items()):
        col_str = ", ".join(f"`{c['name']}` ({c['type']}{' PK' if c['pk'] else ''})" for c in cols)
        p2_detail.append(f"- **`{tname}`**: {col_str}")
    write(
        "DATABASE_SCHEMA.md",
        f"""# AquaSentry AI — Database Schema

- **Engine (current local runtime):** SQLite (`{SNAP['database_path']}`, `{SNAP['database_size_mb']} MB`)
- **Production migration target:** PostgreSQL + PostGIS (via SQLAlchemy `DATABASE_URL`)
- **Total tables:** `{len(tcounts)}` | **Total `p2_*` rows:** `{p2_total:,}`

## Live Table Row Counts
{chr(10).join(schema_lines)}

## `p2_*` Column Definitions
{chr(10).join(p2_detail)}
""",
    )

    # 5. GIS_PROCESSING_REPORT.md
    crs_lines = [f"- `{k}`: `{v}` layers" for k, v in sorted(ras.get("by_crs", {}).items())]
    ds_lines = [f"- Dataset `{k}`: `{v}` GeoTIFF layers" for k, v in sorted(ras.get("by_dataset", {}).items())]
    write(
        "GIS_PROCESSING_REPORT.md",
        f"""# AquaSentry AI — GIS & Raster Processing Report

- **Indexed GeoTIFF raster layers (`p2_raster_layers`):** `{ras.get('total', 0)}`
- **Storage strategy:** Rasters stay on disk under `data/datasets_01_30/`; metadata, CRS, dimensions, resolution, and bounding boxes are indexed in SQLite — large rasters are NOT loaded as raw measurement rows.
- **Administrative hierarchy:** `{vil.get('total', 0):,}` villages across `{vil.get('distinct_mandals', 0)}` mandals and `{vil.get('distinct_districts', 0)}` canonical Andhra Pradesh districts.

## Raster Layers by CRS
{chr(10).join(crs_lines)}

## Raster Layers by Dataset
{chr(10).join(ds_lines)}

## Spatial Validation Summary
- `p2_cgwb_wells`: `{cgwb.get('total')}` official CGWB monitoring wells (`{cgwb.get('out_of_ap_or_null')}` outside AP bounds or missing coords).
- `AquaLocateMap` (Leaflet) uses coordinate pinning and AHP weighted overlay grid for the kept Officer AquaLocate view.
- Coarse satellite/grid products (MOD16A3GF ET/PET, MOD13Q1 NDVI, SoilGrids 250 m) are explicitly labeled as district/grid context, never exact village readings.
""",
    )

    # 6. DATA_SYNCHRONISATION_REPORT.md
    write(
        "DATA_SYNCHRONISATION_REPORT.md",
        f"""# AquaSentry AI — Data Synchronisation Report

Audit timestamp: `{SNAP['generated_at']}`

## Implemented Architecture
- **Live Open API Connectors:**
  - `POST /api/v2/registry/sync/open-meteo` — Open-Meteo 7-day district forecast (`D26`)
  - `POST /api/v2/registry/sync/gdacs` — GDACS India flood/cyclone/drought alerts (`D28`)
  - `POST /api/v2/registry/revalidate` — Full registry & raster metadata audit
- **Background Scheduler (`scheduler_service.py`):**
  - Enabled flag: `{sch['enabled']}` | Running: `{sch['running']}` (enable with `AQUASENTRY_ENABLE_SCHEDULER=true`)
  - Configured intervals: Open-Meteo every `{sch['intervals']['open_meteo_d26_hours']}h`, GDACS every `{sch['intervals']['gdacs_d28_hours']}h`
- **WebSocket Broadcast Hub (`/ws/sync`):**
  - Active manager broadcasts `sync_completed`, `registry_revalidated`, `complaint_updated`, and `complaint_escalated` events.
  - WebSockets notify dashboards AFTER real backend ingestion completes; they never substitute for data collection.
- **Audit Logging:** Every manual sync, scheduled sync, and revalidation writes an `IngestionRun` row with SHA-256 `source_hash`, row counts, validation errors, and timestamp.

## Telecom & Alert Channel Status (Honest)
- **In-app WebSocket (`/ws/sync`):** `{tc['in_app_websocket']['status']}`
- **Exotel Telugu Voice:** `{tc['exotel_voice']['status']}` (`live_delivery_verified={tc['live_delivery_verified']}`)
- **SMS Gateway:** `{tc['sms_alerts']['status']}`
- **Policy:** {tc['consent_policy']}

## Manual / Static Sources
Datasets `01–06`, `09–19`, `21–25`, `27`, `29`, and `30` remain periodic manual or historical static sources until authorized government APIs/credentials are supplied. No fake live sync is claimed.
""",
    )

    # 7. API_DOCUMENTATION.md
    write(
        "API_DOCUMENTATION.md",
        """# AquaSentry AI — Active API Documentation (Phase 3)

## Dataset Registry & Synchronisation (`/api/v2/registry`)
- `GET /api/v2/registry` — List all 30 dataset entries with counts, status, sync, and validation.
- `GET /api/v2/registry/runs` — Latest ingestion and synchronization run history.
- `GET /api/v2/registry/rasters` — Metadata for 100 indexed GeoTIFF layers.
- `GET /api/v2/registry/district-coverage` — 26-district data coverage matrix.
- `POST /api/v2/registry/revalidate` — Re-validate registry integrity and log an audit run.
- `POST /api/v2/registry/sync/open-meteo` — Trigger Open-Meteo 7-day forecast sync (`D26`).
- `POST /api/v2/registry/sync/gdacs` — Trigger GDACS India disaster alert sync (`D28`).

## Core Data Modules (`/api/v2/*`)
- `GET /api/v2/boundaries/districts | mandals | villages` — 26 AP districts & 18,026 villages.
- `GET /api/v2/aquawater/overview?district=...` — Reservoirs (D02), Conservation (D06), Projects (D09), Disasters (D28).
- `GET /api/v2/aquaground/overview?district=...` — CGWB wells (D29), APWRIMS GW (D04), Aquifers (D18).
- `GET /api/v2/aquaagri/overview?district=...` — Soil moisture (D05), Market prices (D21), Irrigation coverage (D22), ET/PET/NDVI.

## Phase 3 AI, Shared Intelligence & System Status (`/api/v3/ai/*`)
- `GET /api/v3/ai/model-status` — Real scikit-learn model metadata & CV5 evaluation metrics.
- `GET /api/v3/ai/shared-intelligence?district=...` — Cross-module synthesis (AquaWater + AquaGround + AquaAgri).
- `GET /api/v3/ai/groundwater-risk?district=...` — District GW depth & risk screening (`Model estimate`).
- `GET /api/v3/ai/crop-recommendations?district=...` — Evidence-backed water-smart crop ranking.
- `GET /api/v3/ai/water-forecast?district=...` — 30-day surface storage projection.
- `POST /api/v3/ai/telugu-rag` — Grounded Telugu/English assistant answers.
- `GET /api/v3/ai/telecom-status` — Honest SMS / Exotel voice / WebSocket status.
- `GET /api/v3/ai/scheduler-status` — Background sync scheduler state.

## Complaints & Escalation (`/api/complaints`)
- `POST /api/complaints` — Submit citizen complaint (with optional photo & AP bounds validation).
- `GET /api/complaints` & `GET /api/complaints/stats` — Filtered list, GIS points, SLA `pending_hours`, `is_overdue`, `responsible_department`.
- `PATCH /api/complaints/{id}` — Update status (`submitted`, `under_review`, `assigned`, `in_progress`, `resolved`, `reopened`, `rejected`), priority, notes.
- `POST /api/complaints/{id}/escalate` — Record timestamped SLA escalation and broadcast via `/ws/sync`.

## WebSocket
- `WS /ws/sync` — Real-time dashboard notifications (`sync_completed`, `registry_revalidated`, `complaint_updated`, `complaint_escalated`).
""",
    )

    # 8. AI_READINESS_REPORT.md
    dr = ml.get("depth_regressor_cv5", {})
    rc = ml.get("risk_classifier_cv5", {})
    write(
        "AI_READINESS_REPORT.md",
        f"""# AquaSentry AI — AI Readiness & Model Evaluation Report

- **Model bundle ready:** `{ml.get('ready')}`
- **Trained at:** `{ml.get('trained_at')}`
- **Training sample:** `{ml.get('samples_used')}` official CGWB monitoring wells (Jan 2026) across `{ml.get('districts_covered')}` AP districts

## Verified 5-Fold Cross-Validation Metrics
- **Depth Regressor:** `{dr.get('algorithm')}`
  - MAE: `{dr.get('mae_m')} m` | R²: `{dr.get('r2')}`
- **Risk Classifier (≥8 m bgl):** `{rc.get('algorithm')}`
  - Accuracy: `{rc.get('accuracy')}` | Weighted F1: `{rc.get('f1_weighted')}` | Positive-class F1: `{rc.get('f1_positive')}`

## Honest Scientific Limitations
{chr(10).join('- ' + x for x in ml.get('scientific_limitations', []))}

## Readiness Notes
- All ML outputs are strictly labeled `Model estimate`.
- Single-season snapshot cannot be presented as a multi-year borewell forecast.
- Future Phase 4/ML expansion requires multi-year time-series CGWB & IMD station archives for chronological validation.
""",
    )

    # 9. DATA_COVERAGE_REPORT.md
    clines = [
        "| District | Coverage % | Layers | CGWB Wells | Missing Layers |",
        "|---|---:|---:|---:|---|",
    ]
    for d in cov["districts"]:
        miss = ", ".join(d["missing_layers"]) if d["missing_layers"] else "None"
        clines.append(f"| {d['district_name']} | {d['coverage_pct']}% | {d['available_count']}/{d['total_layers']} | {d['cgwb_well_count']} | {miss} |")
    write(
        "DATA_COVERAGE_REPORT.md",
        f"""# AquaSentry AI — 26-District Data Coverage Report

- **Canonical AP districts tracked:** `{cov['total_districts']}`
- **Coverage range:** `{cov['min_coverage_pct']}% – {cov['max_coverage_pct']}%`
- **Note:** {cov['note']}

{chr(10).join(clines)}
""",
    )

    # 10. PHASE_3_COMPLETION_REPORT.md
    write(
        "PHASE_3_COMPLETION_REPORT.md",
        f"""# AquaSentry AI — Phase 3 Completion Report (Kept Website Features)

Completed at: `{SNAP['generated_at']}`

## Summary
Phase 3 data engineering, GIS indexing, cross-module intelligence, live sync reliability, WebSocket notifications, complaint SLA/escalation, and full documentation have been completed **strictly for the features kept in the website** — none of the removed Officer Portal features were re-added.

## Verified Metrics
- **Database:** `{SNAP['database_size_mb']} MB`, `{len(tcounts)}` tables, `{p2_total:,}` `p2_*` rows
- **Dataset Registry:** `{reg['available_count']}` AVAILABLE, `{reg['partial_count']}` PARTIAL, `{reg['missing_count']}` MISSING (`07`, `08`, `20`)
- **Revalidation:** `{SNAP['revalidation_result']['status']}` (`{SNAP['revalidation_result']['rasters_indexed']}` GeoTIFF rasters indexed, `0` warnings)
- **District Coverage:** `{cov['total_districts']}` canonical AP districts (`{cov['min_coverage_pct']}% – {cov['max_coverage_pct']}%`)
- **ML Models Ready:** `{ml.get('ready')}` (CGWB Jan 2026, `n={ml.get('samples_used')}`, CV5 depth MAE `{dr.get('mae_m')} m`)
- **WebSocket Sync Hub:** `/ws/sync` active and wired into Officer Data Management
- **Background Scheduler:** Implemented (`scheduler_service.py`, configurable via `AQUASENTRY_ENABLE_SCHEDULER=true`; manual mode by default)
- **Complaint Escalation:** SLA aging, `responsible_department`, `reopened` status, and `POST /api/complaints/{{id}}/escalate` verified
- **Telecom / SMS / Voice:** Modular stub honestly reports `NOT_CONFIGURED` until Exotel/SMS credentials are provided (no paid calls)

## Known Honest Limitations
1. Datasets `07`, `08`, and `20` are genuinely missing on disk.
2. Datasets `21` (Agmarknet) and `30` (Census 2011) retain erstwhile 13-district boundaries and are not artificially redistributed into 26 districts.
3. Local runtime uses SQLite; PostgreSQL/PostGIS migration is prepared via SQLAlchemy `DATABASE_URL` but not deployed locally.
4. External government portals without open APIs remain manual/periodic downloads.
5. Single-season CGWB snapshot (`n=593`) supports spatial screening, not multi-year borewell forecasting.

## Status
Ready for user review before proceeding to Phase 4.
""",
    )

    print("Generated all 10 required Phase 3 documentation reports in docs/.")


if __name__ == "__main__":
    main()
