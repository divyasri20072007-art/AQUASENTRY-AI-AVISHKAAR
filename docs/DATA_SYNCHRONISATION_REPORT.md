# AquaSentry AI — Data Synchronisation Report

Audit timestamp: `2026-12-24T20:00:30.641835+00:00`

## Implemented Architecture
- **Live Open API Connectors:**
  - `POST /api/v2/registry/sync/open-meteo` — Open-Meteo 7-day district forecast (`D26`)
  - `POST /api/v2/registry/sync/gdacs` — GDACS India flood/cyclone/drought alerts (`D28`)
  - `POST /api/v2/registry/revalidate` — Full registry & raster metadata audit
- **Background Scheduler (`scheduler_service.py`):**
  - Enabled flag: `False` | Running: `False` (enable with `AQUASENTRY_ENABLE_SCHEDULER=true`)
  - Configured intervals: Open-Meteo every `6h`, GDACS every `24h`
- **WebSocket Broadcast Hub (`/ws/sync`):**
  - Active manager broadcasts `sync_completed`, `registry_revalidated`, `complaint_updated`, and `complaint_escalated` events.
  - WebSockets notify dashboards AFTER real backend ingestion completes; they never substitute for data collection.
- **Audit Logging:** Every manual sync, scheduled sync, and revalidation writes an `IngestionRun` row with SHA-256 `source_hash`, row counts, validation errors, and timestamp.

## Telecom & Alert Channel Status (Honest)
- **In-app WebSocket (`/ws/sync`):** `ACTIVE`
- **Exotel Telugu Voice:** `NOT_CONFIGURED` (`live_delivery_verified=False`)
- **SMS Gateway:** `NOT_CONFIGURED`
- **Policy:** Citizens must explicitly opt in to SMS or automated voice alerts. No paid telecommunication provider is activated automatically.

## Manual / Static Sources
Datasets `01–06`, `09–19`, `21–25`, `27`, `29`, and `30` remain periodic manual or historical static sources until authorized government APIs/credentials are supplied. No fake live sync is claimed.
