# AquaSentry AI — GIS & Raster Processing Report

- **Indexed GeoTIFF raster layers (`p2_raster_layers`):** `100`
- **Storage strategy:** Rasters stay on disk under `data/datasets_01_30/`; metadata, CRS, dimensions, resolution, and bounding boxes are indexed in SQLite — large rasters are NOT loaded as raw measurement rows.
- **Administrative hierarchy:** `18,026` villages across `688` mandals and `29` canonical Andhra Pradesh districts.

## Raster Layers by CRS
- `EPSG:4326`: `56` layers
- `PROJCS["unknown",GEOGCS["unknown",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563,AUTHORITY["EPSG","7030"]],AUTHORITY["EPSG","6326"]],PRIMEM["Greenwich",0],UNIT["Degree",0.0174532925199433]],PROJECTION["Interrupted_Goode_Homolosine"],PARAMETER["central_meridian",0],PARAMETER["false_easting",0],PARAMETER["false_northing",0],UNIT["metre",1,AUTHORITY["EPSG","9001"]],AXIS["Easting",EAST],AXIS["Northing",NORTH]]`: `2` layers
- `PROJCS["unnamed",GEOGCS["Unknown datum based upon the custom spheroid",DATUM["Not specified (based on custom spheroid)",SPHEROID["Custom spheroid",6371007.181,0]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433,AUTHORITY["EPSG","9122"]]],PROJECTION["Sinusoidal"],PARAMETER["longitude_of_center",0],PARAMETER["false_easting",0],PARAMETER["false_northing",0],UNIT["metre",1,AUTHORITY["EPSG","9001"]],AXIS["Easting",EAST],AXIS["Northing",NORTH]]`: `42` layers

## Raster Layers by Dataset
- Dataset `10`: `54` GeoTIFF layers
- Dataset `11`: `2` GeoTIFF layers
- Dataset `14`: `2` GeoTIFF layers
- Dataset `23`: `30` GeoTIFF layers
- Dataset `27`: `12` GeoTIFF layers

## Spatial Validation Summary
- `p2_cgwb_wells`: `593` official CGWB monitoring wells (`0` outside AP bounds or missing coords).
- `AquaLocateMap` (Leaflet) uses coordinate pinning and AHP weighted overlay grid for the kept Officer AquaLocate view.
- Coarse satellite/grid products (MOD16A3GF ET/PET, MOD13Q1 NDVI, SoilGrids 250 m) are explicitly labeled as district/grid context, never exact village readings.
