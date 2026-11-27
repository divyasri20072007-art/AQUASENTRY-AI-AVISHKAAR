# AquaSentry AI Architecture

## Dual-Mode Independence
- **AquaVision (`/api/vision/analyze`, `/api/vision/compare`)** operates solely on uploaded JPG/JPEG/PNG imagery, optional calibration geometry, and optional field tape measurements. It does not require rainfall or groundwater records.
- **AquaPredict (`/api/prediction/run`, `/api/prediction/{village_id}`)** operates solely on weather, groundwater, demand, supply, and storage inputs. It does not require photographs.
- **AquaExplain (`/api/explain/{village_id}`)** inspects what analyses exist for a village (`NO_ANALYSIS_YET`, `VISION_ONLY`, `PREDICT_ONLY`, `DUAL_MODE_UNIFIED`) and presents cross-mode corroboration or divergence without fusing incompatible units into a single synthetic score.

## Database Schema (15 Core Tables)
Implemented in `backend/app/models/entities.py` using SQLAlchemy 2.0 (SQLite local default, PostgreSQL-compatible):
1. `villages` & `locations` (verified Srikakulam coordinates + provenance)
2. `water_resources` (tanks, open wells, ponds, reservoirs)
3. `groundwater_observations` (`m bgl`, well ID, observation date, provenance)
4. `rainfall_observations` (Open-Meteo historical/forecast, NASA POWER, CSV)
5. `water_demand`, `water_supply`, `storage_info`
6. `uploaded_images` & `image_analysis_results`
7. `predictions` & `risk_assessments`
8. `recommended_interventions`
9. `data_sources` & `data_import_history`
