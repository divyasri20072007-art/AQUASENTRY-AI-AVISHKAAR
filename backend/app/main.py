"""AquaSentry AI FastAPI entrypoint."""

from contextlib import asynccontextmanager
import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from app.api.routes import router as api_router
from app.api.portal.auth import bootstrap_officer_from_env, router as auth_router
from app.api.portal.complaints import router as complaints_router
from app.api.portal.datasets import router as datasets_router
from app.api.portal.modules import router as modules_router
from app.api.v2.boundaries import router as v2_boundaries_router
from app.api.v2.aquawater import router as v2_aquawater_router
from app.api.v2.aquaground import router as v2_aquaground_router
from app.api.v2.aquaagri import router as v2_aquaagri_router
from app.api.v2.registry import router as v2_registry_router
from app.api.v3.ai import router as v3_ai_router
from app.services.phase3.scheduler_service import start_scheduler, stop_scheduler
from app.services.phase3.ws_manager import ws_manager
from app.config import get_settings
from app.database.session import SessionLocal, init_db
from app.services.seed_service import seed_initial_pilot_data

settings = get_settings()

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("aquasentry")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
    init_db()
    db = SessionLocal()
    try:
        seed_initial_pilot_data(db)
        boot_status = bootstrap_officer_from_env(db)
        if boot_status:
            logger.info("Bootstrap officer account synced (%s)", boot_status)
    finally:
        db.close()
    start_scheduler()
    logger.info("AquaSentry AI initialized (env=%s)", settings.app_env)
    yield
    stop_scheduler()


app = FastAPI(
    title=settings.app_name,
    description=(
        "Dual-Mode Rural Water Intelligence, Shortage Prediction and Prevention Platform "
        "(Pilot: Srikakulam District, Andhra Pradesh, India)"
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

upload_path = Path(settings.upload_dir)
upload_path.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(upload_path)), name="uploads")

app.include_router(api_router)
app.include_router(auth_router)
app.include_router(complaints_router)
app.include_router(datasets_router)
app.include_router(modules_router)
app.include_router(v2_boundaries_router)
app.include_router(v2_aquawater_router)
app.include_router(v2_aquaground_router)
app.include_router(v2_aquaagri_router)
app.include_router(v2_registry_router)
app.include_router(v3_ai_router)


@app.websocket("/ws/sync")
async def websocket_sync_events(websocket: WebSocket):
    """Broadcast real synchronization & complaint escalation events to dashboards."""
    await ws_manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception:
        ws_manager.disconnect(websocket)

# Mount Frontend static files for full monolithic Render / Docker deployment
frontend_dist = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if not frontend_dist.exists():
    frontend_dist = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if not frontend_dist.exists():
    frontend_dist = Path(__file__).resolve().parent.parent / "dist"

if frontend_dist.exists() and (frontend_dist / "index.html").exists():
    assets_dir = frontend_dist / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api") or full_path.startswith("docs") or full_path.startswith("openapi.json") or full_path.startswith("uploads"):
            raise HTTPException(status_code=404, detail="Endpoint not found")
        target_file = frontend_dist / full_path
        if target_file.is_file():
            return FileResponse(target_file)
        return FileResponse(frontend_dist / "index.html")
