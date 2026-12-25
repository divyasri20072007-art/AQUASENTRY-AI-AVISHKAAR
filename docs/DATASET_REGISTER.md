# AquaSentry AI — Central Dataset Register (01–30)

Generated from live `aquasentry.db` audit snapshot (`2026-12-24T20:00:30.641835+00:00`).

- **Dataset folder:** `C:\Users\DIVYA19\.gemini\antigravity\scratch\AquaSentry-AI\data\datasets_01_30`
- **Disk folders verified:** `33/30`
- **Registry summary:** `20` AVAILABLE · `7` PARTIAL · `3` MISSING (`07`, `08`, `20`)
- **Total rows imported into `p2_*` tables:** `55,209` (across `44` SQLite tables, `16.77 MB`)

| ID | Dataset Name | Module | Status | Files | Size (MB) | Rows in DB | Latest Obs | Sync Status | Validation |
|---|---|---|---|---:|---:|---:|---|---|---|
| 01 | Rainfall (IMD Distribution & Weekly Departure PDFs + LGD Directory ZIP) | aquawater | PARTIAL | 5 | 7.65 | 0 | 2026-12-20 (ZIP timestamp) | ON_DISK_ONLY | Verified on disk |
| 02 | Major & Medium Reservoir Details (APWRIMS) | aquawater | AVAILABLE | 1 | 0.05 | 119 | 2026-12-20 | IMPORTED_LOCAL | Verified in DB |
| 03 | Minor Irrigation (MI) Tank Fill Report (APWRIMS) | aquawater | AVAILABLE | 1 | 0.01 | 27 | 2026-12-20 (export timestamp) | IMPORTED_LOCAL | Verified in DB |
| 04 | Groundwater Levels, DFMS Flow Meters & APT Stations (APWRIMS) | aquaground | AVAILABLE | 3 | 0.02 | 54 | 2026-12-20 | IMPORTED_LOCAL | Verified in DB |
| 05 | Soil Moisture Summary (5, 30, 100 & 150 cm Depths, APWRIMS) | aquaagri | AVAILABLE | 1 | 0.01 | 28 | 2026-12-20 (export timestamp) | IMPORTED_LOCAL | Verified in DB |
| 06 | Water Conservation Structures (Check Dams, Percolation Tanks, Farm Ponds, MI Tanks, RWH, Cattle Ponds, Check Walls, ARS) | aquawater | AVAILABLE | 14 | 238.06 | 10 | 2026-12-20 | IMPORTED_LOCAL | Verified in DB |
| 07 | MISSING | unassigned | MISSING | 0 | 0.0 | 0 | — | MISSING | Unavailable |
| 08 | MISSING | unassigned | MISSING | 0 | 0.0 | 0 | — | MISSING | Unavailable |
| 09 | Irrigation Projects | aquawater | PARTIAL | 3 | 14.59 | 84 | — | IMPORTED_LOCAL | Verified in DB |
| 10 | DEM Elevation | common | AVAILABLE | 56 | 229.12 | 54 | — | IMPORTED_LOCAL | Verified in DB |
| 11 | Slope and Terrain Characteristics (Derived from Copernicus GLO-30 DEM) | common | AVAILABLE | 3 | 637.65 | 28 | 2011–2015 (base DEM acquisition) | IMPORTED_LOCAL | Verified in DB |
| 12 | Geology and Lithology | aquaground | AVAILABLE | 1 | 2.95 | 0 | 2024 (Macrostrat v2) | ON_DISK_ONLY | Verified on disk |
| 13 | Geomorphology (Landforms) | aquaground | AVAILABLE | 1 | 2.91 | 0 | 2016 (RGNDWM) | ON_DISK_ONLY | Verified on disk |
| 14 | Soil Characteristics (Texture, Depth/BD, pH, SOC, CFVO, CEC, WRB, AWC & Total Nitrogen) | aquaagri | AVAILABLE | 3 | 7.91 | 28 | 2020 (SoilGrids 2.0) | IMPORTED_LOCAL | Verified in DB |
| 15 | Lineaments and Faults | aquaground | AVAILABLE | 1 | 2.14 | 0 | 2020 (GEM) | ON_DISK_ONLY | Verified on disk |
| 16 | Drainage Network and Drainage Density | aquawater | AVAILABLE | 1 | 10.37 | 0 | HydroSHEDS v1.0 / WRIS current | ON_DISK_ONLY | Verified on disk |
| 17 | Land Use / Land Cover (LULC) | aquaagri | AVAILABLE | 1 | 7.38 | 26 | 2021 (local) / 2023 (verified online STAC) | IMPORTED_LOCAL | Verified in DB |
| 18 | Hydrogeology and Aquifer Information (EXACT recovered name) | aquaground | AVAILABLE | 1 | 0.2 | 61 | 2025 (GWR 2025) | IMPORTED_LOCAL | Verified in DB |
| 19 | Borewell and Groundwater Exploration Data (EXACT recovered name) | aquaground | PARTIAL | 2 | 34.22 | 0 | 2026 | ON_DISK_ONLY | Verified on disk |
| 20 | MISSING | unassigned | MISSING | 0 | 0.0 | 0 | — | MISSING | Unavailable |
| 21 | Agricultural Market Prices | aquaagri | PARTIAL | 1 | 2.02 | 29,361 | — | IMPORTED_LOCAL | Verified in DB |
| 22 | Irrigation Coverage | aquaagri | AVAILABLE | 2 | 8.69 | 52 | — | IMPORTED_LOCAL | Verified in DB |
| 23 | Evapotranspiration | aquaagri | PARTIAL | 31 | 101.99 | 30 | — | IMPORTED_LOCAL | Verified in DB |
| 24 | Temperature Data | aquaagri | AVAILABLE | 1 | 2.64 | 2,342 | — | IMPORTED_LOCAL | Verified in DB |
| 25 | Relative Humidity | aquaagri | AVAILABLE | 1 | 1.79 | 2,327 | — | IMPORTED_LOCAL | Verified in DB |
| 26 | Weather Forecast | aquawater | PARTIAL | 4 | 0.13 | 300 | 2026-12-30 | SYNC_SUCCESS | Verified in DB |
| 27 | NDVI | aquaagri | AVAILABLE | 13 | 80.59 | 12 | — | IMPORTED_LOCAL | Verified in DB |
| 28 | Flood Drought | aquawater | PARTIAL | 4 | 2.97 | 140 | 2026-11-01 | SYNC_SUCCESS | Verified in DB |
| 29 | Well Groundwater Monitoring | aquaground | AVAILABLE | 3 | 11.11 | 593 | — | IMPORTED_LOCAL | Verified in DB |
| 30 | Population Households | common | AVAILABLE | 4 | 12.33 | 677 | — | IMPORTED_LOCAL | Verified in DB |

> Original raw dataset files are preserved read-only and never overwritten.
