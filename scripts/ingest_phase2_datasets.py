"""AquaSentry AI — Phase 2 Idempotent Dataset Ingestion ETL.

Run with the GIS Python environment (has openpyxl, rasterio, geopandas, pypdf):
  C:\\Users\\DIVYA19\\.gemini\\antigravity\\scratch\\AquaSentry_Datasets_10_19\\.venv\\Scripts\\python.exe scripts\\ingest_phase2_datasets.py
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import html
import json
import re
import sys
from datetime import date, datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any, Optional

REPO_ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = REPO_ROOT / "backend"
DATA_ROOT = REPO_ROOT / "data" / "datasets_01_30"
sys.path.insert(0, str(BACKEND_DIR))
_backend_sp = BACKEND_DIR / ".venv" / "Lib" / "site-packages"
if _backend_sp.exists():
    sys.path.append(str(_backend_sp))

import openpyxl  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import Session, sessionmaker  # noqa: E402

try:
    import rasterio  # noqa: E402
    HAS_RASTERIO = True
except Exception:
    HAS_RASTERIO = False

from app.database.session import Base  # noqa: E402
import app.models.entities  # noqa: F401, E402
from app.models.phase2_entities import (  # noqa: E402
    APAquiferUnit,
    APCGWBWell,
    APCensus2011,
    APConservationSummary,
    APDisasterEvent,
    APDistrict,
    APDistrictEnvironment,
    APGroundwaterAPT,
    APGroundwaterDistrict,
    APIrrigationCoverage,
    APIrrigationProject,
    APMITankDistrict,
    APMarketPrice,
    APRasterLayer,
    APReservoirSnapshot,
    APSoilMoistureDistrict,
    APVillageIndex,
    APWeatherDailySummary,
    APWeatherForecast,
    DatasetRegistry,
    IngestionRun,
)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def to_float(v: Any) -> Optional[float]:
    if v is None:
        return None
    s = str(v).strip().replace(",", "").replace("%", "")
    if s in {"", "-", "NA", "N/A", "null", "None", "—", "Nil", "NIL"}:
        return None
    try:
        return float(s)
    except ValueError:
        m = re.search(r"-?\d+(?:\.\d+)?", s)
        return float(m.group(0)) if m else None


def to_int(v: Any) -> Optional[int]:
    fv = to_float(v)
    return int(round(fv)) if fv is not None else None


def to_date(v: Any) -> Optional[date]:
    if v is None:
        return None
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    s = str(v).strip()[:10]
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%Y/%m/%d"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            pass
    return None


class _HTMLTableParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.rows: list[list[str]] = []
        self._cur_row: Optional[list[str]] = None
        self._cur_cell: Optional[list[str]] = None

    def handle_starttag(self, tag: str, attrs) -> None:
        t = tag.lower()
        if t == "tr":
            self._cur_row = []
        elif t in ("td", "th") and self._cur_row is not None:
            self._cur_cell = []

    def handle_data(self, data: str) -> None:
        if self._cur_cell is not None:
            self._cur_cell.append(data)

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t in ("td", "th") and self._cur_cell is not None and self._cur_row is not None:
            txt = html.unescape("".join(self._cur_cell))
            txt = re.sub(r"\s+", " ", txt).strip()
            self._cur_row.append(txt)
            self._cur_cell = None
        elif t == "tr" and self._cur_row is not None:
            if any(c for c in self._cur_row):
                self.rows.append(self._cur_row)
            self._cur_row = None


def parse_html_xls(path: Path) -> list[list[str]]:
    parser = _HTMLTableParser()
    parser.feed(path.read_text(encoding="utf-8", errors="ignore"))
    return parser.rows


def already_ingested(db: Session, dataset_id: str, source_file: str, fhash: str) -> bool:
    return (
        db.query(IngestionRun)
        .filter(
            IngestionRun.dataset_id == dataset_id,
            IngestionRun.source_file == source_file,
            IngestionRun.source_hash == fhash,
            IngestionRun.status.in_(["success", "partial"]),
        )
        .first()
        is not None
    )


def log_run(
    db: Session,
    dataset_id: str,
    source_file: str,
    fhash: str,
    status: str,
    read: int,
    inserted: int,
    skipped: int,
    errors: Optional[list[str]] = None,
    notes: Optional[str] = None,
) -> None:
    existing = (
        db.query(IngestionRun)
        .filter_by(dataset_id=dataset_id, source_file=source_file, source_hash=fhash)
        .first()
    )
    if existing:
        existing.status = status
        existing.rows_read = read
        existing.rows_inserted = inserted
        existing.rows_skipped = skipped
        existing.validation_errors = (errors or [])[:25]
        existing.notes = notes
        existing.ran_at = datetime.now(timezone.utc)
    else:
        db.add(
            IngestionRun(
                dataset_id=dataset_id,
                source_file=source_file,
                source_hash=fhash,
                status=status,
                rows_read=read,
                rows_inserted=inserted,
                rows_skipped=skipped,
                validation_errors=(errors or [])[:25],
                notes=notes,
            )
        )
    db.commit()


def _ring_centroid(geom: dict) -> tuple[Optional[float], Optional[float]]:
    coords: list[tuple[float, float]] = []

    def _walk(obj):
        if isinstance(obj, (list, tuple)) and len(obj) >= 2 and isinstance(obj[0], (int, float)):
            coords.append((float(obj[1]), float(obj[0])))
        elif isinstance(obj, (list, tuple)):
            for item in obj:
                _walk(item)

    _walk(geom.get("coordinates", []))
    if not coords:
        return None, None
    lats = [c[0] for c in coords]
    lons = [c[1] for c in coords]
    return round(sum(lats) / len(lats), 5), round(sum(lons) / len(lons), 5)


def ingest_boundaries(db: Session) -> dict[str, int]:
    counts = {"districts": 0, "villages": 0}
    dist_path = DATA_ROOT / "00_AP_Boundaries" / "ap_26_districts.geojson"
    if dist_path.exists():
        fh = sha256_file(dist_path)
        if not already_ingested(db, "00", dist_path.name, fh):
            geo = json.loads(dist_path.read_text(encoding="utf-8"))
            ins = skip = 0
            for feat in geo.get("features", []):
                props = feat.get("properties") or {}
                dname = str(props.get("district_name") or props.get("DISTRICT") or props.get("name") or "").strip()
                if not dname:
                    skip += 1
                    continue
                did = str(props.get("district_id") or re.sub(r"[^a-z0-9]+", "_", dname.lower()).strip("_"))
                lat, lon = _ring_centroid(feat.get("geometry") or {})
                existing = db.query(APDistrict).filter_by(district_id=did).first()
                if existing:
                    existing.centroid_lat, existing.centroid_lon = lat, lon
                    skip += 1
                else:
                    db.add(APDistrict(
                        district_id=did,
                        district_name=dname,
                        centroid_lat=lat,
                        centroid_lon=lon,
                        area_sqkm=to_float(props.get("area_sqkm")),
                    ))
                    ins += 1
            db.commit()
            log_run(db, "00", dist_path.name, fh, "success", ins + skip, ins, skip)
            counts["districts"] = ins

    vil_path = DATA_ROOT / "00_AP_Boundaries" / "ap_villages_search_index.csv"
    if vil_path.exists():
        fh = sha256_file(vil_path)
        if db.query(APVillageIndex).count() == 0:
            ins = skip = read = 0
            seen_keys: set[str] = set()
            batch = []
            with vil_path.open("r", encoding="utf-8", errors="ignore", newline="") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    read += 1
                    vn = str(row.get("v") or row.get("village_name") or row.get("village") or "").strip()
                    mn = str(row.get("m") or row.get("mandal_name") or row.get("mandal") or "").strip()
                    dn = str(row.get("d") or row.get("district_name") or row.get("district") or "").strip()
                    if not (vn and dn):
                        skip += 1
                        continue
                    vkey = f"{dn.lower()}|{mn.lower()}|{vn.lower()}"
                    if vkey in seen_keys:
                        skip += 1
                        continue
                    seen_keys.add(vkey)
                    batch.append(APVillageIndex(
                        village_key=vkey[:180],
                        village_name=vn[:140],
                        mandal_name=mn[:140],
                        district_name=dn[:120],
                        latitude=to_float(row.get("lat") or row.get("latitude") or row.get("y")),
                        longitude=to_float(row.get("lon") or row.get("lng") or row.get("longitude") or row.get("x")),
                    ))
                    ins += 1
                    if len(batch) >= 2000:
                        db.bulk_save_objects(batch)
                        db.commit()
                        batch.clear()
            if batch:
                db.bulk_save_objects(batch)
                db.commit()
            log_run(db, "00", vil_path.name, fh, "success", read, ins, skip)
            counts["villages"] = ins
    return counts


SKIP_REGIONS = {
    "total", "grand total", "andhra pradesh", "coastal andhra region",
    "rayalaseema region", "state average", "average", "district",
    "reservoir", "reservoir details", "mitank_fill_report", "soil moisture summary",
}


def ingest_d02_reservoirs(db: Session) -> int:
    files = sorted((DATA_ROOT / "Dataset_02_Reservoirs" / "Original").glob("*.xls"))
    total_ins = 0
    for p in files:
        fh = sha256_file(p)
        rows = parse_html_xls(p)
        db.query(APReservoirSnapshot).delete()
        db.commit()
        ins = skip = 0
        for r in rows:
            if len(r) < 10:
                continue
            name = r[0].strip()
            if not name or name.lower() in SKIP_REGIONS or "frl" in r[1].lower():
                skip += 1
                continue
            # Verified APWRIMS Reservoir Details 18-col schema:
            # [0] Name, [1] FRL ft, [2] Gross TMC, [3] DSL ft, [4] Dead TMC,
            # [5] DateTime, [6] Cur Level ft, [7] Cur Storage TMC, [8] Flood Cushion TMC,
            # [9] Last Year TMC, ..., [14] Inflow, [15] Outflow, [16] Basin, [17] District
            frl = to_float(r[1])
            gross = to_float(r[2])
            dsl = to_float(r[3])
            dead = to_float(r[4])
            obs_t = r[5]
            cur_lvl = to_float(r[6])
            cur_st = to_float(r[7])
            flood_c = to_float(r[8])
            last_y = to_float(r[9])
            inflow = to_float(r[14]) if len(r) > 14 else None
            outflow = to_float(r[15]) if len(r) > 15 else None
            basin = r[16].strip() if len(r) > 16 and r[16].strip() not in {"-", ""} else None
            dist = r[17].strip() if len(r) > 17 and r[17].strip() not in {"-", ""} else None
            if gross is None and cur_st is None:
                skip += 1
                continue
            db.add(APReservoirSnapshot(
                reservoir_name=name[:160],
                basin=basin[:120] if basin else None,
                district=dist[:120] if dist else None,
                frl_ft=frl,
                gross_capacity_tmc=gross,
                dead_storage_level_ft=dsl,
                dead_storage_tmc=dead,
                current_level_ft=cur_lvl,
                current_storage_tmc=cur_st,
                flood_cushion_tmc=flood_c,
                last_year_storage_tmc=last_y,
                inflow_cusecs=inflow,
                outflow_cusecs=outflow,
                observed_at_text=obs_t[:120] if obs_t else None,
                snapshot_label="2026-12-20",
            ))
            ins += 1
        db.commit()
        log_run(db, "02", p.name, fh, "success", len(rows), ins, skip, notes="Verified 18-col APWRIMS schema; region/total summary rows excluded")
        total_ins += ins
    return total_ins


def ingest_d03_mi_tanks(db: Session) -> int:
    files = sorted((DATA_ROOT / "Dataset_03_MI_Tanks" / "Original").glob("*.xls"))
    total_ins = 0
    for p in files:
        fh = sha256_file(p)
        rows = parse_html_xls(p)
        db.query(APMITankDistrict).delete()
        db.commit()
        ins = skip = 0
        for r in rows:
            if len(r) < 11:
                continue
            dist = r[0].strip()
            if not dist or dist.lower() in SKIP_REGIONS:
                skip += 1
                continue
            tanks = to_int(r[1])
            cap = to_float(r[2])
            if tanks is None and cap is None:
                skip += 1
                continue
            db.add(APMITankDistrict(
                district=dist[:120],
                total_tanks=tanks,
                storage_capacity_tmc=cap,
                current_storage_tmc=to_float(r[3]),
                fill_pct=to_float(r[4]),
                last_year_storage_tmc=to_float(r[5]),
                change_storage_tmc=to_float(r[6]),
                tanks_full=to_int(r[7]),
                tanks_75pct=to_int(r[8]),
                tanks_50pct=to_int(r[9]),
                tanks_25pct=to_int(r[10]),
                tanks_0pct=to_int(r[11]) if len(r) > 11 else None,
                snapshot_label="2026-12-20",
            ))
            ins += 1
        db.commit()
        log_run(db, "03", p.name, fh, "success", len(rows), ins, skip, notes="28 AP districts; region/total rows excluded")
        total_ins += ins
    return total_ins


def ingest_d04_groundwater(db: Session) -> int:
    total_ins = 0
    for p in sorted((DATA_ROOT / "Dataset_04_Groundwater" / "Original").glob("GW_Levels_*.xls")):
        fh = sha256_file(p)
        rows = parse_html_xls(p)
        db.query(APGroundwaterDistrict).delete()
        db.commit()
        ins = skip = 0
        for r in rows:
            if len(r) < 5:
                continue
            dist = r[0].strip()
            if not dist or dist.lower() in SKIP_REGIONS or "levels" in dist.lower():
                skip += 1
                continue
            cur = to_float(r[1])
            if cur is None:
                skip += 1
                continue
            db.add(APGroundwaterDistrict(
                district=dist[:120],
                current_mbgl=cur,
                last_year_mbgl=to_float(r[2]),
                pre_monsoon_mbgl=to_float(r[3]),
                post_monsoon_mbgl=to_float(r[4]),
                available_gw_tmc=to_float(r[8]) if len(r) > 8 else None,
                snapshot_label="2026-12-20",
            ))
            ins += 1
        db.commit()
        log_run(db, "04", p.name, fh, "success", len(rows), ins, skip, notes="28 AP districts; region/total rows excluded")
        total_ins += ins

    for p in sorted((DATA_ROOT / "Dataset_04_Groundwater" / "Original").glob("APT_Table_*.xls")):
        fh = sha256_file(p)
        if already_ingested(db, "04", p.name, fh):
            continue
        rows = parse_html_xls(p)
        ins = skip = 0
        for r in rows:
            if len(r) < 6:
                continue
            name, dist = r[0].strip(), r[1].strip()
            if not name or name.lower() in {"apt name", "apt_table"} or not dist:
                continue
            if db.query(APGroundwaterAPT).filter_by(apt_name=name[:160], district=dist[:120]).first():
                skip += 1
                continue
            db.add(APGroundwaterAPT(
                apt_name=name[:160],
                district=dist[:120],
                mandal=r[2][:120] if r[2] else None,
                geology=r[3][:160] if r[3] else None,
                static_water_level_mbgl=to_float(r[4]),
                discharge_lps=to_float(r[5]),
            ))
            ins += 1
        db.commit()
        log_run(db, "04", p.name, fh, "success", len(rows), ins, skip)
        total_ins += ins
    return total_ins


def ingest_d05_soil_moisture(db: Session) -> int:
    total_ins = 0
    for p in sorted((DATA_ROOT / "Dataset_05_Soil_Moisture" / "Original").glob("*.xls")):
        fh = sha256_file(p)
        rows = parse_html_xls(p)
        db.query(APSoilMoistureDistrict).delete()
        db.commit()
        ins = skip = 0
        for r in rows:
            if len(r) < 9:
                continue
            dist = r[0].strip()
            if not dist or dist.lower() in SKIP_REGIONS:
                skip += 1
                continue
            if to_float(r[1]) is None and to_float(r[2]) is None:
                skip += 1
                continue
            db.add(APSoilMoistureDistrict(
                district=dist[:120],
                sm_5cm_tmc=to_float(r[1]),
                sm_5cm_pct=to_float(r[2]),
                sm_30cm_tmc=to_float(r[3]),
                sm_30cm_pct=to_float(r[4]),
                sm_100cm_tmc=to_float(r[5]),
                sm_100cm_pct=to_float(r[6]),
                sm_150cm_tmc=to_float(r[7]),
                sm_150cm_pct=to_float(r[8]),
                snapshot_label="2026-12-20",
            ))
            ins += 1
        db.commit()
        log_run(db, "05", p.name, fh, "success", len(rows), ins, skip, notes="28 AP districts; region/total rows excluded")
        total_ins += ins
    return total_ins


def ingest_d06_conservation(db: Session) -> int:
    p = DATA_ROOT / "Dataset_06_Water_Conservation_Structures" / "Processed" / "Dataset_06_AP_Water_Conservation_Structures_Summary.xlsx"
    if not p.exists():
        return 0
    fh = sha256_file(p)
    if already_ingested(db, "06", p.name, fh):
        return 0
    wb = openpyxl.load_workbook(p, read_only=True, data_only=True)
    ws = wb["Structures_Summary"]
    ins = skip = read = 0
    for i, row in enumerate(ws.iter_rows(values_only=True)):
        if i == 0:
            continue
        read += 1
        sf = str(row[0] or "").strip()
        cat = str(row[1] or "").strip()
        if not sf or not cat:
            skip += 1
            continue
        if db.query(APConservationSummary).filter_by(category=cat[:120], source_file=sf[:180]).first():
            skip += 1
            continue
        db.add(APConservationSummary(
            source_file=sf[:180],
            category=cat[:120],
            feature_count=to_int(row[2]) or 0,
            valid_ap_coords=to_int(row[3]) or 0,
            with_capacity=to_int(row[4]) or 0,
            distinct_districts=to_int(row[5]) or 0,
            source=str(row[8] or "Dataset 06 — APWRIMS WFS")[:200],
        ))
        ins += 1
    wb.close()
    db.commit()
    log_run(db, "06", p.name, fh, "success", read, ins, skip)
    return ins


def ingest_d09_projects(db: Session) -> int:
    p = DATA_ROOT / "Dataset_09_Irrigation_Projects" / "Dataset_09_AP_Irrigation_Projects.xlsx"
    if not p.exists():
        return 0
    fh = sha256_file(p)
    if already_ingested(db, "09", p.name, fh):
        return 0
    wb = openpyxl.load_workbook(p, read_only=True, data_only=True)
    ins = skip = read = 0
    seen: set[tuple[str, str]] = {(x.project_name, x.category) for x in db.query(APIrrigationProject).all()}
    for sn in ("Data", "SPV_Projects_Annex_7_3_7_6"):
        if sn not in wb.sheetnames:
            continue
        ws = wb[sn]
        for i, row in enumerate(ws.iter_rows(values_only=True)):
            if i == 0:
                continue
            read += 1
            if sn == "Data":
                name, cat, dist, river, pct, status_t, new_ay, stab_ay, cap, frl = (
                    row[1], row[2], row[3], row[4], row[5], row[6], row[7], row[8],
                    row[9] if len(row) > 9 else None,
                    row[10] if len(row) > 10 else None,
                )
            else:
                name, cat, dist, river, pct, status_t, new_ay, stab_ay, cap, frl = (
                    row[2], row[3], row[4], row[5], row[6], row[7], row[8], row[9], None, None,
                )
            pn = str(name or "").strip()[:220]
            ct = str(cat or "Major Irrigation").strip()[:100]
            if not pn or (pn, ct) in seen:
                skip += 1
                continue
            seen.add((pn, ct))
            db.add(APIrrigationProject(
                project_name=pn,
                category=ct,
                district_location=str(dist or "")[:220] or None,
                river_source=str(river or "")[:160] or None,
                pct_work_done=to_float(pct),
                operational_status=str(status_t or "")[:120] or None,
                new_ayacut_acres=to_float(new_ay),
                stabilized_ayacut_acres=to_float(stab_ay),
                storage_capacity_tmc=to_float(cap),
                frl_m=to_float(frl),
            ))
            ins += 1
    wb.close()
    db.commit()
    log_run(db, "09", p.name, fh, "success", read, ins, skip)
    return ins


def ingest_d11_14_17_env(db: Session) -> int:
    merged: dict[str, dict[str, Any]] = {}
    p11 = DATA_ROOT / "Dataset_11_Slope_Terrain" / "Dataset_11_Slope_Terrain.xlsx"
    if p11.exists():
        wb = openpyxl.load_workbook(p11, read_only=True, data_only=True)
        for i, r in enumerate(wb["District_Terrain_Stats_26"].iter_rows(values_only=True)):
            if i == 0 or not r[0]:
                continue
            did = str(r[1] or r[0]).strip().lower()
            merged.setdefault(did, {"district_name": str(r[0]).strip(), "district_id": did}).update({
                "area_sqkm": to_float(r[2]),
                "slope_mean_deg": to_float(r[4]),
                "slope_max_deg": to_float(r[5]),
                "tri_mean_m": to_float(r[7]),
            })
        wb.close()
    p14 = DATA_ROOT / "Dataset_14_Soil_Characteristics" / "Dataset_14_Soil_Characteristics.xlsx"
    if p14.exists():
        wb = openpyxl.load_workbook(p14, read_only=True, data_only=True)
        for i, r in enumerate(wb["District_Soil_Stats_26"].iter_rows(values_only=True)):
            if i == 0 or not r[0]:
                continue
            did = str(r[1] or r[0]).strip().lower()
            merged.setdefault(did, {"district_name": str(r[0]).strip(), "district_id": did}).update({
                "sand_pct": to_float(r[2]),
                "silt_pct": to_float(r[3]),
                "clay_pct": to_float(r[4]),
                "soc_g_kg": to_float(r[5]),
                "ph_h2o": to_float(r[6]),
                "bulk_density_g_cm3": to_float(r[7]),
                "awc_derived": to_float(r[8]),
                "usda_texture_class": str(r[10]).strip()[:80] if len(r) > 10 and r[10] else None,
            })
        wb.close()
    p17 = DATA_ROOT / "Dataset_17_Land_Use_Land_Cover" / "Dataset_17_Land_Use_Land_Cover.xlsx"
    if p17.exists():
        wb = openpyxl.load_workbook(p17, read_only=True, data_only=True)
        sn = "WorldCover2021_Dist_26" if "WorldCover2021_Dist_26" in wb.sheetnames else "WorldCover2020_Dist_26"
        for i, r in enumerate(wb[sn].iter_rows(values_only=True)):
            if i == 0 or not r[0]:
                continue
            did = str(r[1] or r[0]).strip().lower()
            merged.setdefault(did, {"district_name": str(r[0]).strip(), "district_id": did}).update({
                "lulc_year": to_int(r[2]),
                "forest_pct": to_float(r[4]),
                "cropland_pct": to_float(r[7]),
                "builtup_pct": to_float(r[8]),
                "bare_sparse_pct": to_float(r[9]),
                "water_pct": to_float(r[10]),
                "wetland_pct": to_float(r[11]) if len(r) > 11 else None,
            })
        wb.close()

    ins = 0
    for did, vals in merged.items():
        obj = db.query(APDistrictEnvironment).filter_by(district_id=did).first()
        if obj:
            for k, v in vals.items():
                setattr(obj, k, v)
        else:
            db.add(APDistrictEnvironment(**vals))
            ins += 1
    db.commit()
    return ins


def ingest_d18_aquifers(db: Session) -> int:
    p = DATA_ROOT / "Dataset_18_Hydrogeology_Aquifer" / "Dataset_18_Hydrogeology_Aquifer.xlsx"
    if not p.exists():
        return 0
    fh = sha256_file(p)
    if already_ingested(db, "18", p.name, fh):
        return 0
    wb = openpyxl.load_workbook(p, read_only=True, data_only=True)
    ws = wb["CGWB_Major_Aquifers_AP"]
    ins = skip = 0
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i == 0 or not r[2]:
            continue
        db.add(APAquiferUnit(
            aquifer_code=str(r[3] or r[1] or "")[:40] or None,
            aquifer_name=str(r[4] or r[2])[:160],
            aquifer_system=str(r[5] or "")[:120] or None,
            aquifer_type=str(r[6] or "")[:160] or None,
            depth_zone_m=str(r[7] or "")[:80] or None,
            transmissivity_m2_day=str(r[10] or "")[:80] if len(r) > 10 else None,
            yield_m3_per_day=str(r[11] or "")[:80] if len(r) > 11 else None,
        ))
        ins += 1
    wb.close()
    db.commit()
    log_run(db, "18", p.name, fh, "success", ins, ins, skip)
    return ins


def ingest_d21_market_prices(db: Session) -> int:
    p = DATA_ROOT / "Dataset_21_Agricultural_Market_Prices" / "Dataset_21_AP_Agricultural_Market_Prices.xlsx"
    if not p.exists():
        return 0
    fh = sha256_file(p)
    if already_ingested(db, "21", p.name, fh):
        return 0
    wb = openpyxl.load_workbook(p, read_only=True, data_only=True)
    ws = wb["Data"]
    seen: set[tuple] = set()
    batch = []
    ins = skip = read = 0
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i == 0:
            continue
        read += 1
        dist = str(r[1] or "").strip()[:120]
        mkt = str(r[2] or "").strip()[:160]
        grp = str(r[3] or "").strip()[:100] or None
        cmd = str(r[4] or "").strip()[:140]
        var = str(r[5] or "").strip()[:120] or None
        adate = to_date(r[7])
        if not (dist and cmd):
            skip += 1
            continue
        key = (dist, mkt, cmd, var or "", adate)
        if key in seen:
            skip += 1
            continue
        seen.add(key)
        batch.append(APMarketPrice(
            district=dist,
            market=mkt,
            commodity_group=grp,
            commodity=cmd,
            variety=var,
            arrival_date=adate,
            min_price=to_float(r[8]),
            max_price=to_float(r[9]),
            modal_price=to_float(r[10]),
            unit=str(r[11] or "INR per Quintal")[:40],
        ))
        ins += 1
        if len(batch) >= 3000:
            db.bulk_save_objects(batch)
            db.commit()
            batch.clear()
    if batch:
        db.bulk_save_objects(batch)
        db.commit()
    wb.close()
    log_run(db, "21", p.name, fh, "success", read, ins, skip)
    return ins


def ingest_d22_irrigation_coverage(db: Session) -> int:
    p = DATA_ROOT / "Dataset_22_Irrigation_Coverage" / "Dataset_22_AP_Irrigation_Coverage.xlsx"
    if not p.exists():
        return 0
    fh = sha256_file(p)
    if already_ingested(db, "22", p.name, fh):
        return 0
    wb = openpyxl.load_workbook(p, read_only=True, data_only=True)
    ins = skip = read = 0
    for sn, idx_map in [
        ("Data", dict(dist=0, yr=2, mt=4, c=5, t=6, w=7, o=8, tot=9)),
        ("District_Gross_2023_24", dict(dist=0, yr=1, mt=2, c=3, t=4, w=5, o=6, tot=7)),
    ]:
        if sn not in wb.sheetnames:
            continue
        for i, r in enumerate(wb[sn].iter_rows(values_only=True)):
            if i == 0:
                continue
            read += 1
            dist = str(r[idx_map["dist"]] or "").strip()[:120]
            yr = str(r[idx_map["yr"]] or "2023-24").strip()[:24]
            mt = str(r[idx_map["mt"]] or "").strip()[:40]
            if not dist or not mt:
                skip += 1
                continue
            if db.query(APIrrigationCoverage).filter_by(district=dist, agri_year=yr, metric_type=mt).first():
                skip += 1
                continue
            db.add(APIrrigationCoverage(
                district=dist,
                agri_year=yr,
                metric_type=mt,
                canals_lakh_ha=to_float(r[idx_map["c"]]),
                tanks_lakh_ha=to_float(r[idx_map["t"]]),
                wells_lakh_ha=to_float(r[idx_map["w"]]),
                others_lakh_ha=to_float(r[idx_map["o"]]),
                total_lakh_ha=to_float(r[idx_map["tot"]]),
            ))
            ins += 1
    wb.close()
    db.commit()
    log_run(db, "22", p.name, fh, "success", read, ins, skip)
    return ins


def ingest_d24_d25_weather(db: Session) -> dict[str, int]:
    out = {"24": 0, "25": 0}
    cutoff = date(2026, 6, 1)  # Store recent 6+ months per station to keep SQLite snappy while preserving full XLSX on disk

    p24 = DATA_ROOT / "Dataset_24_Temperature_Data" / "Dataset_24_AP_Temperature_Data.xlsx"
    if p24.exists():
        fh = sha256_file(p24)
        if not already_ingested(db, "24", p24.name, fh):
            wb = openpyxl.load_workbook(p24, read_only=True, data_only=True)
            ws = wb["Data"]
            seen: set[tuple] = set()
            batch = []
            ins = skip = read = 0
            for i, r in enumerate(ws.iter_rows(values_only=True)):
                if i == 0:
                    continue
                read += 1
                dt = to_date(r[0])
                if not dt or dt < cutoff:
                    skip += 1
                    continue
                dist = str(r[1] or "").strip()[:120]
                st = str(r[2] or "").strip()[:160]
                key = ("24", dist, st, dt)
                if not dist or key in seen:
                    skip += 1
                    continue
                seen.add(key)
                batch.append(APWeatherDailySummary(
                    dataset_id="24",
                    district=dist,
                    station_name=st,
                    latitude=to_float(r[4]),
                    longitude=to_float(r[5]),
                    obs_date=dt,
                    tmax_c=to_float(r[6]),
                    tmin_c=to_float(r[7]),
                    tmean_c=to_float(r[8]),
                    is_gridded=False,
                    provenance_label="Measured",
                    source="Dataset 24 — NOAA NCEI GHCNh",
                ))
                ins += 1
                if len(batch) >= 2000:
                    db.bulk_save_objects(batch)
                    db.commit()
                    batch.clear()
            if batch:
                db.bulk_save_objects(batch)
                db.commit()
            wb.close()
            log_run(db, "24", p24.name, fh, "success", read, ins, skip, notes=f"Ingested station obs >= {cutoff.isoformat()} (full historical XLSX preserved on disk)")
            out["24"] = ins

    p25 = DATA_ROOT / "Dataset_25_Relative_Humidity" / "Dataset_25_AP_Relative_Humidity.xlsx"
    if p25.exists():
        fh = sha256_file(p25)
        if not already_ingested(db, "25", p25.name, fh):
            wb = openpyxl.load_workbook(p25, read_only=True, data_only=True)
            ws = wb["Data"]
            seen = set()
            batch = []
            ins = skip = read = 0
            for i, r in enumerate(ws.iter_rows(values_only=True)):
                if i == 0:
                    continue
                read += 1
                dt = to_date(r[0])
                if not dt or dt < cutoff:
                    skip += 1
                    continue
                dist = str(r[1] or "").strip()[:120]
                st = str(r[2] or "").strip()[:160]
                key = ("25", dist, st, dt)
                if not dist or key in seen:
                    skip += 1
                    continue
                seen.add(key)
                batch.append(APWeatherDailySummary(
                    dataset_id="25",
                    district=dist,
                    station_name=st,
                    latitude=to_float(r[4]),
                    longitude=to_float(r[5]),
                    obs_date=dt,
                    rh_morning_pct=to_float(r[6]),
                    rh_evening_pct=to_float(r[7]),
                    rh_mean_pct=to_float(r[8]),
                    is_gridded=False,
                    provenance_label="Measured",
                    source="Dataset 25 — NOAA NCEI GHCNh",
                ))
                ins += 1
                if len(batch) >= 2000:
                    db.bulk_save_objects(batch)
                    db.commit()
                    batch.clear()
            if batch:
                db.bulk_save_objects(batch)
                db.commit()
            wb.close()
            log_run(db, "25", p25.name, fh, "success", read, ins, skip, notes=f"Ingested station RH >= {cutoff.isoformat()} (full historical XLSX preserved on disk)")
            out["25"] = ins
    return out


def ingest_d26_forecasts(db: Session) -> int:
    p = DATA_ROOT / "Dataset_26_Weather_Forecast" / "Dataset_26_Weather_Forecast.xlsx"
    if not p.exists():
        return 0
    fh = sha256_file(p)
    if already_ingested(db, "26", p.name, fh):
        return 0
    wb = openpyxl.load_workbook(p, read_only=True, data_only=True)
    ws = wb["OpenMeteo_7Day_Sample"]
    ins = skip = read = 0
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i == 0:
            continue
        read += 1
        dist = str(r[0] or "").strip()[:120]
        vdate = to_date(r[5])
        if not dist or not vdate:
            skip += 1
            continue
        if db.query(APWeatherForecast).filter_by(district=dist, valid_date=vdate).first():
            skip += 1
            continue
        db.add(APWeatherForecast(
            district=dist,
            district_hq=str(r[1] or "")[:120] or None,
            latitude=to_float(r[2]),
            longitude=to_float(r[3]),
            issue_date=str(r[4] or "")[:40] or None,
            valid_date=vdate,
            tmax_c=to_float(r[6]),
            tmin_c=to_float(r[7]),
            precipitation_mm=to_float(r[8]),
            rain_prob_pct=to_float(r[9]),
            weather_code=to_int(r[10]),
            source="Dataset 26 — Open-Meteo 7-day sample",
        ))
        ins += 1
    wb.close()
    db.commit()
    log_run(db, "26", p.name, fh, "success", read, ins, skip)
    return ins


def ingest_d28_disasters(db: Session) -> int:
    ins = 0
    # Read GDACS JSON directly (avoids openpyxl 'NaN' int quirk in XLSX)
    gdacs_p = DATA_ROOT / "Dataset_28_Flood_Drought" / "GDACS_India_FL_TC_DR_2014_2026.json"
    if gdacs_p.exists():
        fh = sha256_file(gdacs_p)
        if not already_ingested(db, "28", gdacs_p.name, fh):
            raw = json.loads(gdacs_p.read_text(encoding="utf-8", errors="ignore"))
            feats = raw.get("features", []) if isinstance(raw, dict) else []
            skip = 0
            for feat in feats:
                props = feat.get("properties") or {}
                geom = feat.get("geometry") or {}
                eid = str(props.get("eventid") or "").strip()[:80]
                if not eid or db.query(APDisasterEvent).filter_by(event_id=eid, source="GDACS").first():
                    skip += 1
                    continue
                coords = geom.get("coordinates") or []
                lon = coords[0] if isinstance(coords, list) and len(coords) >= 2 and isinstance(coords[0], (int, float)) else None
                lat = coords[1] if isinstance(coords, list) and len(coords) >= 2 and isinstance(coords[1], (int, float)) else None
                rel = "AP Bounding Box / Named AP Event" if (lat and lon and 12.4 <= lat <= 19.3 and 76.5 <= lon <= 85.0) or "andhra" in str(props.get("name", "")).lower() else "India Region"
                db.add(APDisasterEvent(
                    event_id=eid,
                    hazard_type=str(props.get("eventtype") or "Hazard")[:100],
                    event_name=str(props.get("name") or eid)[:240],
                    start_date=str(props.get("fromdate") or "")[:10] or None,
                    end_date=str(props.get("todate") or "")[:10] or None,
                    alert_level=str(props.get("alertlevel") or "")[:40] or None,
                    severity_summary=str(props.get("description") or (props.get("severitydata") or {}).get("severitytext") or "") or None,
                    latitude=lat,
                    longitude=lon,
                    ap_relevance=rel,
                    report_url=str((props.get("url") or {}).get("report") or "")[:500] or None,
                    source="GDACS",
                ))
                ins += 1
            db.commit()
            log_run(db, "28", gdacs_p.name, fh, "success", len(feats), ins, skip)

    glide_p = DATA_ROOT / "Dataset_28_Flood_Drought" / "ind_glide_events.csv"
    if glide_p.exists():
        fh = sha256_file(glide_p)
        if not already_ingested(db, "28", glide_p.name, fh):
            g_ins = g_skip = g_read = 0
            with glide_p.open("r", encoding="utf-8", errors="ignore", newline="") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    g_read += 1
                    txt_all = " ".join(str(v) for v in row.values()).lower()
                    if "andhra" not in txt_all and "ap" not in str(row.get("location", "")).lower():
                        g_skip += 1
                        continue
                    eid = str(row.get("glide_number") or row.get("glidenumber") or row.get("event_id") or f"GL-{g_read}").strip()[:80]
                    if db.query(APDisasterEvent).filter_by(event_id=eid, source="HDX_GLIDE").first():
                        g_skip += 1
                        continue
                    db.add(APDisasterEvent(
                        event_id=eid,
                        hazard_type=str(row.get("event_type") or row.get("hazard") or "Historical")[:100],
                        event_name=str(row.get("event_name") or row.get("comments") or eid)[:240],
                        start_date=str(row.get("start_date") or row.get("year") or "")[:20] or None,
                        severity_summary=str(row.get("comments") or row.get("location") or "")[:600] or None,
                        ap_relevance="Andhra Pradesh Historical",
                        source="HDX_GLIDE",
                    ))
                    g_ins += 1
            db.commit()
            log_run(db, "28", glide_p.name, fh, "success", g_read, g_ins, g_skip)
            ins += g_ins
    return ins


def ingest_d29_cgwb_wells(db: Session) -> int:
    p = DATA_ROOT / "Dataset_29_Well_Groundwater_Monitoring" / "Dataset_29_AP_Well_Groundwater_Monitoring.xlsx"
    if not p.exists():
        return 0
    fh = sha256_file(p)
    if already_ingested(db, "29", p.name, fh):
        return 0
    wb = openpyxl.load_workbook(p, read_only=True, data_only=True)
    ws = wb["Data"]
    ins = skip = read = 0
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i == 0 or not r[0]:
            continue
        read += 1
        wid = str(r[0]).strip()[:60]
        odate = to_date(r[10])
        if db.query(APCGWBWell).filter_by(well_id=wid, observation_date=odate).first():
            skip += 1
            continue
        db.add(APCGWBWell(
            well_id=wid,
            well_name=str(r[1] or wid)[:160],
            well_type=str(r[2] or "Official CGWB Monitoring Well (NHS)")[:120],
            district=str(r[3] or "")[:120],
            mandal=str(r[4] or "")[:120] or None,
            latitude=to_float(r[5]),
            longitude=to_float(r[6]),
            water_level_mbgl=to_float(r[9]),
            observation_date=odate,
            unit=str(r[11] or "m bgl")[:20],
        ))
        ins += 1
    wb.close()
    db.commit()
    log_run(db, "29", p.name, fh, "success", read, ins, skip)
    return ins


def ingest_d30_census(db: Session) -> int:
    p = DATA_ROOT / "Dataset_30_Population_Households" / "Dataset_30_AP_Census_2011_Population_Households.xlsx"
    if not p.exists():
        return 0
    fh = sha256_file(p)
    if already_ingested(db, "30", p.name, fh):
        return 0
    wb = openpyxl.load_workbook(p, read_only=True, data_only=True)
    ins = skip = read = 0
    if "AP_Districts_2011" in wb.sheetnames:
        for i, r in enumerate(wb["AP_Districts_2011"].iter_rows(values_only=True)):
            if i == 0 or not r[1]:
                continue
            read += 1
            dc = str(r[1]).strip()[:20]
            if db.query(APCensus2011).filter_by(district_code=dc, mandal_code="TOTAL").first():
                skip += 1
                continue
            db.add(APCensus2011(
                district_code=dc,
                district_name_2011=str(r[2] or "")[:120],
                mandal_code="TOTAL",
                mandal_name="District Total",
                households=to_int(r[3]),
                total_population=to_int(r[4]),
                male_population=to_int(r[5]),
                female_population=to_int(r[6]),
                rural_population=to_int(r[8]),
            ))
            ins += 1
    if "Data" in wb.sheetnames:
        for i, r in enumerate(wb["Data"].iter_rows(values_only=True)):
            if i == 0 or not r[1]:
                continue
            read += 1
            dc = str(r[1]).strip()[:20]
            mc = str(r[3] or "").strip()[:20]
            if not mc or db.query(APCensus2011).filter_by(district_code=dc, mandal_code=mc).first():
                skip += 1
                continue
            db.add(APCensus2011(
                district_code=dc,
                district_name_2011=str(r[2] or "")[:120],
                mandal_code=mc,
                mandal_name=str(r[4] or "")[:120],
                households=to_int(r[6]),
                total_population=to_int(r[7]),
                male_population=to_int(r[8]),
                female_population=to_int(r[9]),
                rural_population=to_int(r[11]),
            ))
            ins += 1
    wb.close()
    db.commit()
    log_run(db, "30", p.name, fh, "success", read, ins, skip)
    return ins


def index_raster_layers(db: Session) -> int:
    ins = 0
    for tif in sorted(DATA_ROOT.rglob("*.tif*")):
        rel = tif.relative_to(DATA_ROOT).as_posix()
        top = rel.split("/", 1)[0]
        m = re.match(r"Dataset_(\d{2})_", top)
        if not m:
            continue
        ds_id = m.group(1)
        if db.query(APRasterLayer).filter_by(dataset_id=ds_id, relative_path=rel[:320]).first():
            continue
        crs_s = w = h = rx = ry = bounds = None
        if HAS_RASTERIO:
            try:
                with rasterio.open(tif) as src:
                    crs_s = str(src.crs) if src.crs else None
                    w, h = int(src.width), int(src.height)
                    rx, ry = round(float(src.res[0]), 6), round(float(src.res[1]), 6)
                    bounds = [round(float(x), 5) for x in src.bounds]
            except Exception:
                pass
        db.add(APRasterLayer(
            dataset_id=ds_id,
            relative_path=rel[:320],
            product_name=tif.stem[:120],
            crs=crs_s,
            width=w,
            height=h,
            resolution_x=rx,
            resolution_y=ry,
            bounds_json=bounds,
            size_mb=round(tif.stat().st_size / 1048576, 3),
        ))
        ins += 1
    db.commit()
    return ins


def sync_dataset_registry(db: Session) -> int:
    cat = json.loads((DATA_ROOT / "datasets_01_30_catalog.json").read_text(encoding="utf-8"))
    MODULE_MAP = {
        "01": "aquawater", "02": "aquawater", "03": "aquawater", "04": "aquaground",
        "05": "aquaagri", "06": "aquawater", "07": "unassigned", "08": "unassigned",
        "09": "aquawater", "10": "common", "11": "common", "12": "aquaground",
        "13": "aquaground", "14": "aquaagri", "15": "aquaground", "16": "aquawater",
        "17": "aquaagri", "18": "aquaground", "19": "aquaground", "20": "unassigned",
        "21": "aquaagri", "22": "aquaagri", "23": "aquaagri", "24": "aquaagri",
        "25": "aquaagri", "26": "aquawater", "27": "aquaagri", "28": "aquawater",
        "29": "aquaground", "30": "common",
    }
    REC_COUNTS = {
        "02": db.query(APReservoirSnapshot).count(),
        "03": db.query(APMITankDistrict).count(),
        "04": db.query(APGroundwaterDistrict).count() + db.query(APGroundwaterAPT).count(),
        "05": db.query(APSoilMoistureDistrict).count(),
        "06": db.query(APConservationSummary).count(),
        "09": db.query(APIrrigationProject).count(),
        "10": db.query(APRasterLayer).filter_by(dataset_id="10").count(),
        "11": db.query(APDistrictEnvironment).count() + db.query(APRasterLayer).filter_by(dataset_id="11").count(),
        "14": db.query(APDistrictEnvironment).count() + db.query(APRasterLayer).filter_by(dataset_id="14").count(),
        "17": db.query(APDistrictEnvironment).count(),
        "18": db.query(APAquiferUnit).count(),
        "21": db.query(APMarketPrice).count(),
        "22": db.query(APIrrigationCoverage).count(),
        "23": db.query(APRasterLayer).filter_by(dataset_id="23").count(),
        "24": db.query(APWeatherDailySummary).filter_by(dataset_id="24").count(),
        "25": db.query(APWeatherDailySummary).filter_by(dataset_id="25").count(),
        "26": db.query(APWeatherForecast).count(),
        "27": db.query(APRasterLayer).filter_by(dataset_id="27").count(),
        "28": db.query(APDisasterEvent).count(),
        "29": db.query(APCGWBWell).count(),
        "30": db.query(APCensus2011).count(),
    }
    now = datetime.now(timezone.utc)
    updated = 0
    for ds in cat.get("datasets", []):
        num = ds["dataset_number"]
        meta_path = DATA_ROOT / ds["folder"] / "Metadata" / f"Dataset_{num}_Metadata.json"
        meta = {}
        if meta_path.exists():
            try:
                meta = json.loads(meta_path.read_text(encoding="utf-8"))
            except Exception:
                pass
        rc = REC_COUNTS.get(num, 0)
        status = ds["status"]
        sync_status = "IMPORTED_LOCAL" if rc > 0 else ("ON_DISK_ONLY" if status != "MISSING" else "MISSING")
        val_status = "Verified in DB" if rc > 0 else ("Verified on disk" if status != "MISSING" else "Unavailable")
        row = db.query(DatasetRegistry).filter_by(dataset_id=num).first()
        if not row:
            row = DatasetRegistry(dataset_id=num, name=ds["folder"], folder_name=ds["folder"])
            db.add(row)
        row.name = meta.get("dataset_name") or ds["folder"].replace(f"Dataset_{num}_", "").replace("_", " ")
        row.folder_name = ds["folder"]
        row.source = meta.get("official_source_organization") or "See dataset metadata"
        row.source_url = meta.get("source_webpage_url")
        row.module_association = MODULE_MAP.get(num, "unassigned")
        row.observation_date = meta.get("latest_observation_date")
        row.availability_status = status
        row.validation_status = val_status
        row.sync_status = sync_status
        row.records_imported = rc
        row.data_file_count = ds.get("data_file_count", 0)
        row.size_mb = ds.get("size_mb", 0.0)
        if rc > 0:
            row.last_sync_at = now
        row.notes = meta.get("known_limitations")
        updated += 1
    db.commit()
    return updated


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--db-url", default=f"sqlite:///{(BACKEND_DIR / 'aquasentry.db').as_posix()}")
    args = parser.parse_args()

    engine = create_engine(args.db_url, connect_args={"check_same_thread": False} if args.db_url.startswith("sqlite") else {})
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(bind=engine)
    db = SessionLocal()
    try:
        print(f"=== AquaSentry AI Phase 2 Ingestion -> {args.db_url} ===")
        print("00 Boundaries:", ingest_boundaries(db))
        print("02 Reservoirs inserted:", ingest_d02_reservoirs(db))
        print("03 MI Tanks inserted:", ingest_d03_mi_tanks(db))
        print("04 Groundwater + APT inserted:", ingest_d04_groundwater(db))
        print("05 Soil Moisture inserted:", ingest_d05_soil_moisture(db))
        print("06 Conservation summaries inserted:", ingest_d06_conservation(db))
        print("09 Irrigation projects inserted:", ingest_d09_projects(db))
        print("11/14/17 District environment inserted:", ingest_d11_14_17_env(db))
        print("18 Aquifer units inserted:", ingest_d18_aquifers(db))
        print("21 Market prices inserted:", ingest_d21_market_prices(db))
        print("22 Irrigation coverage inserted:", ingest_d22_irrigation_coverage(db))
        print("24/25 Weather obs inserted:", ingest_d24_d25_weather(db))
        print("26 Forecasts inserted:", ingest_d26_forecasts(db))
        print("28 Disasters inserted:", ingest_d28_disasters(db))
        print("29 CGWB Wells inserted:", ingest_d29_cgwb_wells(db))
        print("30 Census 2011 inserted:", ingest_d30_census(db))
        print("GeoTIFF Rasters indexed (rasterio=%s):" % HAS_RASTERIO, index_raster_layers(db))
        print("Central DatasetRegistry rows synced:", sync_dataset_registry(db))

        print("\n=== FINAL DB ROW COUNTS ===")
        for label, model in [
            ("p2_ap_districts", APDistrict),
            ("p2_ap_villages", APVillageIndex),
            ("p2_reservoirs (D02)", APReservoirSnapshot),
            ("p2_mi_tanks (D03)", APMITankDistrict),
            ("p2_gw_district_levels (D04)", APGroundwaterDistrict),
            ("p2_gw_apt_stations (D04)", APGroundwaterAPT),
            ("p2_soil_moisture (D05)", APSoilMoistureDistrict),
            ("p2_conservation_structures (D06)", APConservationSummary),
            ("p2_irrigation_projects (D09)", APIrrigationProject),
            ("p2_district_environment (D11/14/17)", APDistrictEnvironment),
            ("p2_aquifer_units (D18)", APAquiferUnit),
            ("p2_market_prices (D21)", APMarketPrice),
            ("p2_irrigation_coverage (D22)", APIrrigationCoverage),
            ("p2_weather_obs (D24/25)", APWeatherDailySummary),
            ("p2_weather_forecasts (D26)", APWeatherForecast),
            ("p2_disaster_events (D28)", APDisasterEvent),
            ("p2_cgwb_wells (D29)", APCGWBWell),
            ("p2_census_2011 (D30)", APCensus2011),
            ("p2_raster_layers (D10/11/14/23/27)", APRasterLayer),
            ("p2_dataset_registry", DatasetRegistry),
        ]:
            print(f"  {label:38s}: {db.query(model).count():,}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
