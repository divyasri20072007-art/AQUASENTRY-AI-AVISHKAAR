# AquaSentry AI 🌊
### Dual-Mode Water Intelligence, Shortage Prediction and Prevention Platform
> **Tagline:** *Observe. Predict. Explain. Prevent.*  
> **Initial Pilot Region:** Srikakulam District, Andhra Pradesh, India (Coastal Northern AP)

---

## 🏆 Executive Summary

**AquaSentry AI** is a rural water intelligence and shortage prevention platform designed specifically for district collectors, Gram Panchayat water secretaries, and rural engineering departments.

Unlike conventional dashboards that create fake AI summaries or hallucinate groundwater levels from surface photos, AquaSentry AI operates on **strict scientific honesty and dual-mode decoupling**:
- **AquaVision (Mode 1)**: Inspects physical surface water structures (storage tanks, open wells, village ponds) using transparent computer vision and calibration geometry. It **never claims to calculate underground aquifer depth from an ordinary photograph**.
- **AquaPredict (Mode 2)**: Computes a multi-day water-balance forecast using live **Open-Meteo** weather APIs (strictly adhering to the 16-day physical forecast horizon), verified **CGWB / India-WRIS** groundwater observations in `m bgl`, and daily demand/supply metrics.
- **AquaLocate (Mode 3 / Spatial Hydrogeology)**: Analyzes underground groundwater potential for ANY terrain (roads, open land, agricultural fields, forests, hills) using EXIF GPS extraction, interactive map pinning, and a Multi-Criteria Evaluation (MCE) / Analytical Hierarchy Process (AHP) weighted overlay combining lithology (25%), slope (20%), drainage proximity (15%), soil permeability (15%), rainfall (15%), and land cover infiltration (10%). Integrates verified field well observations with deduplicated CSV batch import.
- **AquaExplain**: Synthesizes insights when visual, forecast, and hydrogeological data streams exist, clearly identifying **corroboration** or **divergence** without forcing unrelated metrics into a synthetic black-box score.
- **AquaAction**: Recommends ROI-ranked, budget-constrained interventions using knapsack optimization.

---

## 🏛 Architecture Diagram

```mermaid
flowchart TD
    subgraph UI["Unified Glassmorphic UI (React 18 + Vite 6 + Tailwind v4)"]
        Nav["Global Village Selector & Light/Dark Theme Controller"]
        VBg["Underwater Animated Canvas (Waves + Caustics + Bubbles)"]
        P1["AquaVision Studio (Drag & Drop, Region Segmentation, Multi-Date)"]
        P2["AquaPredict Engine (14/21-Day Horizons, Weather, Water Balance)"]
        P7["AquaLocate GIS (EXIF GPS Extraction, AHP Potential Grid, Field Wells)"]
        P3["AquaExplain Panel (Corroboration vs Divergence Matrix)"]
        P4["AquaAction Planner (Knapsack Budget Optimizer)"]
        P5["Groundwater Station (Inverted m bgl, CGWB CSV Importer)"]
        P6["GIS Map (Dark Matter Leaflet Markers & Risk Heatmap)"]
    end

    subgraph Backend["FastAPI High-Performance Engine (Python 3.12)"]
        API["FastAPI REST Endpoints (/api/*)"]
        VisionMod["OpenCV HSV & Texture Water Segmentation Engine"]
        PredictMod["Water-Balance Trend & Heuristic Risk Scorer (0-100)"]
        LocateMod["Hydrogeological AHP Engine & Spatial GeoJSON Generator"]
        ExplainMod["Cross-Modal Intelligence Synthesizer"]
        ActionMod["Constrained Knapsack Intervention Optimizer"]
    end

    subgraph Sources["Verified Environmental Data Integrations"]
        OM["Open-Meteo Forecast & Historical Archive API (16-Day Ceiling)"]
        NASA["NASA POWER Solar & Evapotranspiration Fallback API"]
        CGWB["Central Ground Water Board & India-WRIS (m bgl Datasets)"]
        DB[(SQLite / PostgreSQL 15 Relational Tables with Provenance)]
    end

    P1 -->|Image Upload & Geometry| VisionMod
    P2 -->|Forecast Horizon Request| PredictMod
    P7 -->|EXIF GPS / Pin Coordinates| LocateMod
    PredictMod --> OM
    PredictMod --> NASA
    PredictMod --> CGWB
    PredictMod --> DB
    LocateMod --> DB
    VisionMod --> API
    PredictMod --> API
    LocateMod --> API
    API --> ExplainMod
    API --> ActionMod
    API --> DB
```

---

## ⚡ 1-Click Launch (Instant Demo)

### Method A: Windows Batch Launcher (Recommended)
Double-click `run_aquasentry.bat` or run:
```cmd
run_aquasentry.bat
```
*This automatically seeds the database, starts the FastAPI backend on port 8000, and launches Vite on port 5173.*

### Method B: PowerShell Launcher
```powershell
.\run_aquasentry.ps1
```

### Method C: Manual Startup
```powershell
# 1. Start Backend
cd backend
.\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload --port 8000

# 2. In a second terminal, start Frontend
cd frontend
npm run dev
```

- **Frontend Application:** [http://localhost:5173](http://localhost:5173)
- **Interactive Swagger API Documentation:** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- **Service Health Check:** [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)

---

## 🎯 3-Minute Hackathon Demo Script (For Judges)

### Minute 1: The Core Problem & Dual-Mode Philosophy
1. Open [http://localhost:5173](http://localhost:5173) in your browser.
2. Toggle the **Dark / Light mode** switch in the top bar to showcase the deep ocean palette (`#071827`, `#00C8E8`, `#18D6C0`) and the animated water particle/wave canvas.
3. State to the judges:
   > *"Most water tech solutions either make false claims—like estimating underground aquifer levels from an ordinary well photo—or rely on static spreadsheets. AquaSentry AI decouples surface visual observation from groundwater/weather balance modeling, guaranteeing 100% scientific integrity."*

### Minute 2: AquaVision & Calibration Honesty
1. Navigate to **AquaVision** (`/vision`).
2. Drag and drop any image from `data/sample_images/water_tank_sample.png`.
3. Check **Use Tank Calibration** and enter height = 4.0m, diameter = 4.0m.
4. Click **Run AquaVision Analysis**:
   - Note the OpenCV HSV water region overlay.
   - Note the calculated visible coverage percentage and estimated volume.
   - Highlight the **Confidence Level** and **Honest Limitations Badge**: clearly states that surface water coverage does not measure underground reserves or prove a village-wide shortage.
5. Click **Compare Observations** to display multi-date visual progression.

### Minute 2.5: AquaLocate Underground Potential Detection
1. Navigate to **AquaLocate** (`/locate`) via the top bar or sidebar.
2. Drag and drop any landscape photograph (roads, open land, agricultural fields, rocky landscapes, or village surroundings) or click **Select Sample Image**.
3. Observe the automated **EXIF GPS Detection**:
   - If the image contains geotags, latitude and longitude are extracted and locked automatically.
   - If GPS is absent, the system prompts the user to pinpoint the location on the interactive dark Leaflet map or enter coordinates (strictly adhering to scientific integrity—never guessing location).
4. Choose the survey radius (**1 km²**, **2 km²**, or **5 km²**) and primary landscape context.
5. Click **Run AquaLocate Analysis**:
   - Inspect the interactive **2D Groundwater Potential Heatmap** rendered as calculated GeoJSON spatial grid cells.
   - Adjust the **Tile Opacity Slider** to inspect real satellite/OpenStreetMap road and topographical layers beneath.
   - Note the **Color Legend**: Dark Blue (Very High $\ge 78$), Light Blue (High $65-77$), Green (Moderate $50-64$), Yellow (Low $35-49$), Red (Very Low $< 35$).
   - Click individual grid cells to inspect specific contributing AHP factor scores (Lithology, Slope, Drainage Proximity, Soil Permeability, Rainfall, Land Cover).
   - View nearby **Verified CGWB Field Wells** plotted with direct `m bgl` depth measurements.
   - Demonstrate the **CSV Batch Well Importer** with real-time deduplication and instant map synchronization.

### Minute 3: AquaPredict, AquaExplain & AquaAction
1. Navigate to **Demo Scenarios** in the top bar or sidebar. Select **Scenario B: Drought & High Deficit**.
   - Note the prominent amber disclaimer: `SIMULATED DEMONSTRATION DATA – NOT A REAL OBSERVATION`.
2. Go to **Dashboard** (`/dashboard`):
   - Watch the animated storage gauge and count-up numbers.
   - View live Open-Meteo weather integration for Srikakulam with 16-day forecast limits.
   - View the GIS Leaflet village risk map.
3. Go to **AquaExplain** (`/intelligence`):
   - Show how the platform cross-corroborates Stream 1 (Visual Surface Water), Stream 2 (Hydro-Meteorological Balance), and Stream 3 (Hydrogeological Groundwater Potential) in one unified synthesis without misleading data blurring.
4. Go to **AquaAction** (`/actions`):
   - Set available Gram Panchayat budget to **₹40,000**.
   - Watch the knapsack optimizer select top ROI interventions (borewell leak repairs, scheduled rationing, recharge pits) within exact budget constraints.

---

## 🔬 Scientific Honesty & Data Governance Rules

1. **No Ground Water Estimation from Photos Alone**: An image of an open well surface or landscape photograph cannot calculate underground aquifer depth directly. AquaVision measures surface coverage with known geometry; AquaLocate extracts geotags to anchor a multi-criteria spatial hydrogeological evaluation.
2. **Forecast Horizon Integrity**: Open-Meteo physical weather forecasts terminate at 16 days. For 21-day projections, Days 17–21 are explicitly labeled as **Assumption Scenarios** based on historical seasonal averages.
3. **No Invented Groundwater Observations**: If no CGWB or manual tape observation exists for a village, the system outputs `NO_VERIFIED_OBSERVATION` rather than fabricating numbers.
4. **Transparent Risk Scoring**: Shortage risk (0–100) is a weighted deterministic water-balance heuristic, not an unexplainable black-box ML hallucination.
5. **Spatial Multi-Criteria AHP Grounding**: AquaLocate calculates underground potential using Analytical Hierarchy Process (AHP) weighted overlay across 6 geological & hydrological factors:
   - **Lithology / Geology (25%)**: Alluvial sand > Khondalite/Charnockite gneiss > Granite gneiss.
   - **Slope / Geomorphology (20%)**: Flat valley fills / gentle plains promote recharge over steep rocky hills.
   - **Drainage Proximity (15%)**: Buffer zones adjacent to Nagavali and Vamsadhara rivers/streams.
   - **Soil Permeability (15%)**: Sandy loam & red sandy soils vs impervious clays.
   - **Annual Rainfall (15%)**: Historical monsoon precipitation isohyets (1000–1200 mm/yr).
   - **Land Cover Infiltration (10%)**: Vegetated cropland & agroforestry vs compacted settlements.
6. **Simulation Labelling**: Any demonstration scenario is prominently stamped across every screen with **`SIMULATED DEMONSTRATION DATA – NOT A REAL OBSERVATION`**.

---

## 🗺 AquaLocate REST API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/aqualocate/analyze` | Multipart upload with image, coordinates, survey size & landscape. Extracts EXIF, computes AHP grid, and finds nearby verified wells. |
| `GET` | `/api/aqualocate/result/{analysis_id}` | Returns complete analysis summary, GWP score, primary zone, high-potential area %, and verified wells. |
| `GET` | `/api/aqualocate/map/{analysis_id}` | Returns RFC 7946 GeoJSON FeatureCollection with spatial polygon cells, GWP scores, categories, and bounding box. |
| `GET` | `/api/aqualocate/explain/{analysis_id}` | Detailed hydrogeological explanation with AHP factor breakdown and scientific limitations. |
| `POST` | `/api/aqualocate/groundwater-observation` | Records a new verified field well measurement (`well_id`, `latitude`, `longitude`, `depth_m_bgl`, `date`, `source`). |
| `POST` | `/api/aqualocate/import-observations` | Batch imports verified well observations from CSV with deduplication against existing records. |
| `GET` | `/api/aqualocate/analyses` | Lists recent groundwater potential analyses. |

---

## 📊 Srikakulam Pilot Coverage

| Village | Mandal | Lat / Lon | Population | Primary Source |
| :--- | :--- | :--- | :--- | :--- |
| **Alikam** | Srikakulam Rural | 18.2949° N, 83.8938° E | 4,250 | OHT & Borewell |
| **Ponduru** | Ponduru | 18.3582° N, 83.7584° E | 12,600 | Nagavali Infiltration Well |
| **Gara** | Gara | 18.3180° N, 84.0410° E | 8,900 | Vamsadhara Canal & Wells |
| **Kalingapatnam** | Gara (Coastal) | 18.3392° N, 84.1264° E | 6,400 | Coastal Aquifer & Tanks |
| **Ranasthalam** | Ranasthalam | 18.2144° N, 83.6741° E | 15,200 | Deep Borewells & Summer Tank |
| **Narasannapeta** | Narasannapeta | 18.4194° N, 84.0456° E | 26,100 | River Intakes & Piped Supply |

---

## 🛠 Tech Stack Details

- **Backend:** FastAPI, Python 3.12, SQLAlchemy 2.0 ORM, SQLite/PostgreSQL, OpenCV (`opencv-python-headless`), Pillow, NumPy, Pandas, Scikit-learn, httpx.
- **Frontend:** React 18, Vite 6, TypeScript 5.6, Tailwind CSS v4, Lucide React, Recharts, Leaflet & React-Leaflet.
- **APIs:** Open-Meteo Weather API, Open-Meteo Archive, NASA POWER.
- **Design System:** Custom Dark Mode (`#071827`, `#091F35`, `#102B40`, `#00C8E8`, `#18D6C0`), Glassmorphism, Fluid Particle Canvas.

---

## 🧪 Verification & Testing

To run the automated verification suite:
```powershell
.\backend\.venv\Scripts\python.exe scripts\verify_backend.py
```
**Results:** 100% of API endpoints, database operations, OpenCV vision routines, water-balance equations, and knapsack optimization algorithms pass with zero errors.

---
*Developed for National Hackathon Presentation — AquaSentry AI Core Engineering Team*
