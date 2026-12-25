"""Lightweight background sync scheduler (zero extra dependencies, safe on Windows)."""

from __future__ import annotations

import asyncio
import hashlib
import logging
import os
from datetime import datetime, timezone

from app.database.session import SessionLocal
from app.models.phase2_entities import IngestionRun
from app.services.phase2.sync_service import sync_gdacs_disasters, sync_open_meteo_forecasts
from app.services.phase3.ws_manager import ws_manager

logger = logging.getLogger("aquasentry.scheduler")

_scheduler_task: asyncio.Task | None = None
_last_run_meta: dict[str, str | None] = {
    "open_meteo_last_attempt": None,
    "gdacs_last_attempt": None,
    "open_meteo_last_status": None,
    "gdacs_last_status": None,
}


def get_scheduler_status() -> dict:
    enabled = os.getenv("AQUASENTRY_ENABLE_SCHEDULER", "false").lower() in {"1", "true", "yes"}
    return {
        "enabled": enabled,
        "running": _scheduler_task is not None and not _scheduler_task.done(),
        "intervals": {
            "open_meteo_d26_hours": 6,
            "gdacs_d28_hours": 24,
        },
        "last_runs": dict(_last_run_meta),
    }


def _record_run(dataset_id: str, source_file: str, status: str, rows_inserted: int, error: str | None) -> None:
    db = SessionLocal()
    try:
        sh = hashlib.sha256(f"{source_file}:{datetime.now(timezone.utc).isoformat()}".encode("utf-8")).hexdigest()[:32]
        db.add(
            IngestionRun(
                dataset_id=dataset_id,
                source_file=source_file,
                source_hash=sh,
                status=status,
                rows_read=rows_inserted,
                rows_inserted=rows_inserted,
                rows_skipped=0,
                validation_errors=[error] if error else [],
                notes=(error or "Scheduled sync run completed.")[:500],
            )
        )
        db.commit()
    except Exception as exc:
        logger.warning("Failed to record ingestion run: %s", exc)
    finally:
        db.close()


async def _run_periodic_sync() -> None:
    """Runs Open-Meteo (6h) and GDACS (24h) syncs cleanly with honest logging."""
    tick = 0
    while True:
        await asyncio.sleep(60)  # allow startup to finish cleanly
        if tick % 360 == 0:  # every 6 hours
            db = SessionLocal()
            try:
                res = await asyncio.to_thread(sync_open_meteo_forecasts, db, 26)
                _last_run_meta["open_meteo_last_attempt"] = datetime.now(timezone.utc).isoformat()
                _last_run_meta["open_meteo_last_status"] = res.get("status")
                _record_run("26", "Open-Meteo API (scheduled)", res.get("status", "UNKNOWN"), int(res.get("synced_rows", 0)), res.get("error"))
                await ws_manager.broadcast("sync_completed", {"dataset_id": "26", **res})
            except Exception as exc:
                logger.warning("Scheduled Open-Meteo sync error: %s", exc)
            finally:
                db.close()
        if tick % 1440 == 0:  # every 24 hours
            db = SessionLocal()
            try:
                res = await asyncio.to_thread(sync_gdacs_disasters, db)
                _last_run_meta["gdacs_last_attempt"] = datetime.now(timezone.utc).isoformat()
                _last_run_meta["gdacs_last_status"] = res.get("status")
                _record_run("28", "GDACS API (scheduled)", res.get("status", "UNKNOWN"), int(res.get("inserted_new", 0)), res.get("error"))
                await ws_manager.broadcast("sync_completed", {"dataset_id": "28", **res})
            except Exception as exc:
                logger.warning("Scheduled GDACS sync error: %s", exc)
            finally:
                db.close()
        tick += 1
        await asyncio.sleep(59)


def start_scheduler() -> None:
    global _scheduler_task
    enabled = os.getenv("AQUASENTRY_ENABLE_SCHEDULER", "false").lower() in {"1", "true", "yes"}
    if not enabled:
        logger.info("Background sync scheduler disabled (set AQUASENTRY_ENABLE_SCHEDULER=true to enable)")
        return
    if _scheduler_task is None or _scheduler_task.done():
        _scheduler_task = asyncio.create_task(_run_periodic_sync())
        logger.info("Background sync scheduler started (Open-Meteo 6h / GDACS 24h)")


def stop_scheduler() -> None:
    global _scheduler_task
    if _scheduler_task and not _scheduler_task.done():
        _scheduler_task.cancel()
        _scheduler_task = None
