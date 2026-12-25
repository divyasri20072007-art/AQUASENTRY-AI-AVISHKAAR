# AquaSentry AI — Active API Documentation (Phase 3)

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
