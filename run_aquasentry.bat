@echo off
TITLE AquaSentry AI - Unified Launch Controller
COLOR 0B

echo =========================================================================
echo                   AQUASENTRY AI - PILOT PLATFORM
echo            Observe. Predict. Explain. Prevent.
echo    Dual-Mode Rural Water Intelligence & Shortage Prevention
echo       Pilot District: Srikakulam, Andhra Pradesh, India
echo =========================================================================
echo.

cd /d "%~dp0"

echo [1/3] Checking environment and database...
if not exist "backend\aquasentry.db" (
    echo [INFO] Initializing SQLite database and Srikakulam pilot coordinates...
    backend\.venv\Scripts\python.exe -c "import sys; sys.path.insert(0, 'backend'); from app.database.session import init_db, SessionLocal; from app.services.seed_service import seed_initial_pilot_data; init_db(); db = SessionLocal(); seed_initial_pilot_data(db); db.close()"
)

echo [2/3] Launching FastAPI Backend (Port 8000)...
start "AquaSentry AI - FastAPI Backend" cmd /k "cd /d "%~dp0backend" && ..\backend\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000 --host 127.0.0.1"

echo [3/3] Launching React Vite Frontend (Port 5173)...
start "AquaSentry AI - Vite UI" cmd /k "cd /d "%~dp0frontend" && npm.cmd run dev"

echo.
echo =========================================================================
echo [SUCCESS] AquaSentry AI services launched!
echo.
echo   * Web Application:  http://localhost:5173
echo   * Interactive API:  http://127.0.0.1:8000/docs
echo   * OpenAPI Spec:     http://127.0.0.1:8000/openapi.json
echo.
echo Press any key to stop all background servers or simply close their windows.
echo =========================================================================
pause
