# AquaSentry AI — Data Integration Report (Kept Website Features)

Audit timestamp: `2026-12-24T20:00:30.641835+00:00`

This report covers **only the features kept in the active website** after the Officer Portal cleanup.

## Kept Portal Modules Connected to Real Data
- **Citizen Portal:** Dashboard, AquaAgri (18,026-village advisor + crop selector), Water & Groundwater Summary, Complaints, Telugu Assistant, Profile & Settings (Login/Register/EN-TE language toggle).
- **Officer Dashboard:** 3 KPI cards (`Datasets On Disk`, `Total Complaints`, `Latest GW Depth`) + **Cross-Module Shared Intelligence** (`/api/v3/ai/shared-intelligence`). *(Removed per user instruction: AP Statewide DB card, Live Pilot Dashboard, Villages & Map.)*
- **Officer AquaWater:** Reservoirs (D02), Conservation Structures (D06), Surface Stress, Irrigation Projects (D09), Disaster Events (D28), `reservoir_inflow_cusecs`, **AquaPredict**, and Phase 3 30-day projection. *(Removed per user instruction: 30-day rainfall charts, MI tanks chart/KPI, Daily Demand, Calibrated Storage, Rainfall 30d, AquaVision, Risk Analysis.)*
- **Officer AquaGround:** Summary & Recharge, Phase 3 ML Groundwater Risk & Depth Screening, CGWB 593-well Leaflet Map, APWRIMS district GW table, Aquifer Units (D18), Groundwater Monitor, and **AquaLocate** coordinate-based map + CSV well importer. *(Removed per user instruction: Photo upload, Hydrogeological synthesis, Verify Well form.)*
- **Officer AquaAgri:** Crop water demand chart, Weather/NDVI/ET readiness, Phase 3 AI Crop Ranker, Soil Moisture 30 cm, APMC Market Prices (D21), and Net vs Gross Irrigation Coverage (D22). *(Removed per user instruction: Soil Information D14 card.)*
- **Officer Complaints:** GIS Leaflet distribution map, category→department routing, SLA aging (`pending_hours / sla_hours`), `reopened` status, and `POST /api/complaints/{id}/escalate`.
- **Officer Data Management:** Central Dataset Registry (01–30), 26-District Coverage Matrix, Sync & Import Run History, Dataset Detail Drawer, Revalidation button, Scheduler & Telecom status strip, and `/ws/sync` live notification indicator.

## Cross-Module Shared Intelligence Verification
- **Srikakulam:** `4` explainable cross-module insights (`0` missing inputs flagged honestly)
- **YSR Kadapa:** `4` insights (`1` missing inputs)
- **Guntur:** `3` insights (`1` missing inputs)
