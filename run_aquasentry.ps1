# AquaSentry AI - PowerShell Unified Launcher
Write-Host "=========================================================================" -ForegroundColor Cyan
Write-Host "                  AQUASENTRY AI - PILOT PLATFORM                         " -ForegroundColor White
Write-Host "            Observe. Predict. Explain. Prevent.                         " -ForegroundColor Yellow
Write-Host "    Dual-Mode Rural Water Intelligence & Shortage Prevention             " -ForegroundColor White
Write-Host "       Pilot District: Srikakulam, Andhra Pradesh, India                 " -ForegroundColor Green
Write-Host "=========================================================================" -ForegroundColor Cyan

$scriptRoot = $PSScriptRoot
Set-Location $scriptRoot

Write-Host "`n[1/3] Checking environment & database initialization..." -ForegroundColor Cyan
& "$scriptRoot\backend\.venv\Scripts\python.exe" -c "import sys; sys.path.insert(0, 'backend'); from app.database.session import init_db, SessionLocal; from app.services.seed_service import seed_initial_pilot_data; init_db(); db = SessionLocal(); seed_initial_pilot_data(db); db.close()"

Write-Host "[2/3] Launching FastAPI Backend on http://127.0.0.1:8000..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$scriptRoot\backend'; & '$scriptRoot\backend\.venv\Scripts\python.exe' -m uvicorn app.main:app --reload --port 8000 --host 127.0.0.1"

Write-Host "[3/3] Launching React + Vite Frontend on http://localhost:5173..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$scriptRoot\frontend'; npm.cmd run dev"

Write-Host "`n=========================================================================" -ForegroundColor Green
Write-Host " [SUCCESS] AquaSentry AI is running!" -ForegroundColor Green
Write-Host "   -> Frontend UI:      http://localhost:5173" -ForegroundColor White
Write-Host "   -> Swagger API Docs: http://127.0.0.1:8000/docs" -ForegroundColor White
Write-Host "   -> Backend Health:   http://127.0.0.1:8000/api/health" -ForegroundColor White
Write-Host "=========================================================================`n" -ForegroundColor Green
