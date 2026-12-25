"""Extract real 26-district zonal means from local GeoTIFFs (D14 SoilGrids N, D23 MOD16A3GF ET/PET, D27 MOD13Q1 NDVI)."""

from __future__ import annotations

import sqlite3
import sys
from pathlib import Path

import geopandas as gpd
import numpy as np
import rasterio
from rasterio.mask import mask

REPO = Path(__file__).resolve().parent.parent
DATA = REPO / "data" / "datasets_01_30"
DB = REPO / "backend" / "aquasentry.db"
BOUND = DATA / "00_AP_Boundaries" / "ap_26_districts.geojson"


def zonal_mean_from_tifs(gdf: gpd.GeoDataFrame, tif_paths: list[Path], scale: float, vmin: float, vmax: float) -> dict[str, tuple[float | None, int]]:
    out: dict[str, tuple[float | None, int]] = {}
    opened = [(p, rasterio.open(p)) for p in tif_paths if p.exists()]
    try:
        for _, row in gdf.iterrows():
            dname = str(row["district_name"])
            geom_orig = row.geometry
            vals = []
            px_total = 0
            for _, src in opened:
                try:
                    g_proj = gpd.GeoSeries([geom_orig], crs=gdf.crs).to_crs(src.crs).iloc[0]
                    arr, _ = mask(src, [g_proj], crop=True, filled=False)
                    data = arr[0]
                    valid_mask = (~np.ma.getmaskarray(data)) & (data >= vmin) & (data <= vmax)
                    cnt = int(valid_mask.sum())
                    if cnt > 0:
                        vals.append((float(data[valid_mask].mean()) * scale, cnt))
                        px_total += cnt
                except Exception:
                    continue
            if px_total > 0:
                wmean = sum(m * c for m, c in vals) / px_total
                out[dname] = (round(wmean, 3), px_total)
            else:
                out[dname] = (None, 0)
    finally:
        for _, src in opened:
            src.close()
    return out


def main() -> None:
    gdf = gpd.read_file(BOUND)
    name_col = "district_name" if "district_name" in gdf.columns else [c for c in gdf.columns if "dist" in c.lower()][0]
    gdf["district_name"] = gdf[name_col].astype(str).str.strip()
    print(f"Loaded {len(gdf)} districts from {BOUND.name}")

    # SoilGrids Nitrogen (0-5cm, cg/kg -> g/kg = *0.01)
    n_tifs = sorted((DATA / "Dataset_14_Soil_Characteristics").rglob("*nitrogen_0-5cm*.tif"))[:1]
    print("SoilGrids N tifs:", [p.name for p in n_tifs])
    n_stats = zonal_mean_from_tifs(gdf, n_tifs, scale=0.01, vmin=1, vmax=50000) if n_tifs else {}

    # MOD16A3GF 2025 Actual ET & PET (kg/m2/yr = mm/yr, scale 0.1, valid 0..32700)
    et_tifs = sorted((DATA / "Dataset_23_Evapotranspiration").rglob("*A2025001*_ET_500m.tif"))
    pet_tifs = sorted((DATA / "Dataset_23_Evapotranspiration").rglob("*A2025001*_PET_500m.tif"))
    if not et_tifs:
        et_tifs = sorted((DATA / "Dataset_23_Evapotranspiration").rglob("*_ET_500m.tif"))[-2:]
        pet_tifs = sorted((DATA / "Dataset_23_Evapotranspiration").rglob("*_PET_500m.tif"))[-2:]
    print("ET tifs:", [p.name for p in et_tifs])
    print("PET tifs:", [p.name for p in pet_tifs])
    et_stats = zonal_mean_from_tifs(gdf, et_tifs, scale=0.1, vmin=0, vmax=32700)
    pet_stats = zonal_mean_from_tifs(gdf, pet_tifs, scale=0.1, vmin=0, vmax=32700)

    # MOD13Q1 latest 2026 composite NDVI (scale 0.0001, valid -2000..10000)
    ndvi_tifs = sorted((DATA / "Dataset_27_NDVI").rglob("*A2026321*_NDVI.tif"))
    if not ndvi_tifs:
        ndvi_tifs = sorted((DATA / "Dataset_27_NDVI").rglob("*_NDVI.tif"))[-2:]
    print("NDVI tifs:", [p.name for p in ndvi_tifs])
    ndvi_stats = zonal_mean_from_tifs(gdf, ndvi_tifs, scale=0.0001, vmin=-2000, vmax=10000)

    conn = sqlite3.connect(DB)
    cur = conn.cursor()
    cur.execute("""
        CREATE TABLE IF NOT EXISTS p2_district_remote_sensing (
            district_name TEXT PRIMARY KEY,
            soil_nitrogen_g_kg REAL,
            et_actual_mm_yr REAL,
            pet_mm_yr REAL,
            et_period TEXT,
            ndvi_mean REAL,
            ndvi_period TEXT,
            provenance_label TEXT,
            sources TEXT
        )
    """)
    for dname in sorted(gdf["district_name"].tolist()):
        nv = n_stats.get(dname, (None, 0))[0]
        etv = et_stats.get(dname, (None, 0))[0]
        petv = pet_stats.get(dname, (None, 0))[0]
        ndv = ndvi_stats.get(dname, (None, 0))[0]
        cur.execute("""
            INSERT OR REPLACE INTO p2_district_remote_sensing
            (district_name, soil_nitrogen_g_kg, et_actual_mm_yr, pet_mm_yr, et_period, ndvi_mean, ndvi_period, provenance_label, sources)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            dname, nv, etv, petv, "2025 Annual (MOD16A3GF.061)",
            ndv, "2026-11-17 to 2026-12-02 (MOD13Q1.061)",
            "Model estimate",
            "SoilGrids 2.0 (D14); MODIS MOD16A3GF (D23); MODIS MOD13Q1 (D27)",
        ))
    conn.commit()
    rows = cur.execute("SELECT COUNT(*), COUNT(soil_nitrogen_g_kg), COUNT(et_actual_mm_yr), COUNT(pet_mm_yr), COUNT(ndvi_mean) FROM p2_district_remote_sensing").fetchone()
    print("STORED p2_district_remote_sensing (total, N, ET, PET, NDVI):", rows)
    for sample in cur.execute("SELECT district_name, soil_nitrogen_g_kg, et_actual_mm_yr, pet_mm_yr, ndvi_mean FROM p2_district_remote_sensing LIMIT 5"):
        print("  SAMPLE:", sample)
    conn.close()


if __name__ == "__main__":
    main()
