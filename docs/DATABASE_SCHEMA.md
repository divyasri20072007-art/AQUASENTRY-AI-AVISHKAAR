# AquaSentry AI — Database Schema

- **Engine (current local runtime):** SQLite (`C:\Users\DIVYA19\.gemini\antigravity\scratch\AquaSentry-AI\backend\aquasentry.db`, `16.77 MB`)
- **Production migration target:** PostgreSQL + PostGIS (via SQLAlchemy `DATABASE_URL`)
- **Total tables:** `44` | **Total `p2_*` rows:** `55,209`

## Live Table Row Counts
| Table | Rows |
|---|---:|
| `aqualocate_analyses` | 2 |
| `aqualocate_observations` | 0 |
| `data_import_history` | 0 |
| `data_sources` | 6 |
| `dataset_sync_logs` | 0 |
| `groundwater_observations` | 8 |
| `image_analysis_results` | 3 |
| `locations` | 34 |
| `p2_ap_districts` | 26 |
| `p2_ap_villages` | 18,026 |
| `p2_aquifer_units` | 61 |
| `p2_census_2011` | 677 |
| `p2_cgwb_wells` | 593 |
| `p2_conservation_structures` | 10 |
| `p2_dataset_registry` | 30 |
| `p2_disaster_events` | 140 |
| `p2_district_environment` | 26 |
| `p2_district_rainfall_30d` | 780 |
| `p2_district_remote_sensing` | 26 |
| `p2_gw_apt_stations` | 26 |
| `p2_gw_district_levels` | 28 |
| `p2_ingestion_runs` | 20 |
| `p2_irrigation_coverage` | 52 |
| `p2_irrigation_projects` | 84 |
| `p2_market_prices` | 29,361 |
| `p2_mi_tanks` | 27 |
| `p2_raster_layers` | 100 |
| `p2_reservoirs` | 119 |
| `p2_soil_moisture` | 28 |
| `p2_weather_forecasts` | 300 |
| `p2_weather_obs` | 4,669 |
| `portal_users` | 0 |
| `predictions` | 4 |
| `rainfall_observations` | 113 |
| `recommended_interventions` | 6 |
| `risk_assessments` | 4 |
| `storage_info` | 2 |
| `system_settings` | 0 |
| `uploaded_images` | 5 |
| `villages` | 34 |
| `water_complaints` | 0 |
| `water_demand` | 2 |
| `water_resources` | 12 |
| `water_supply` | 2 |

## `p2_*` Column Definitions
- **`p2_ap_districts`**: `id` (INTEGER PK), `district_id` (VARCHAR(80)), `district_name` (VARCHAR(120)), `centroid_lat` (FLOAT), `centroid_lon` (FLOAT), `area_sqkm` (FLOAT), `boundary_year` (VARCHAR(40)), `source` (VARCHAR(160))
- **`p2_ap_villages`**: `id` (INTEGER PK), `village_key` (VARCHAR(180)), `village_name` (VARCHAR(140)), `mandal_name` (VARCHAR(140)), `district_name` (VARCHAR(120)), `latitude` (FLOAT), `longitude` (FLOAT), `source` (VARCHAR(160))
- **`p2_aquifer_units`**: `id` (INTEGER PK), `aquifer_code` (VARCHAR(40)), `aquifer_name` (VARCHAR(160)), `aquifer_system` (VARCHAR(120)), `aquifer_type` (VARCHAR(160)), `depth_zone_m` (VARCHAR(80)), `yield_m3_per_day` (VARCHAR(80)), `transmissivity_m2_day` (VARCHAR(80)), `source` (VARCHAR(160))
- **`p2_census_2011`**: `id` (INTEGER PK), `census_year` (INTEGER), `district_code` (VARCHAR(20)), `district_name_2011` (VARCHAR(120)), `mandal_code` (VARCHAR(20)), `mandal_name` (VARCHAR(120)), `households` (INTEGER), `total_population` (INTEGER), `male_population` (INTEGER), `female_population` (INTEGER), `rural_population` (INTEGER), `provenance_label` (VARCHAR(40)), `source` (VARCHAR(180))
- **`p2_cgwb_wells`**: `id` (INTEGER PK), `well_id` (VARCHAR(60)), `well_name` (VARCHAR(160)), `well_type` (VARCHAR(120)), `district` (VARCHAR(120)), `mandal` (VARCHAR(120)), `latitude` (FLOAT), `longitude` (FLOAT), `water_level_mbgl` (FLOAT), `observation_date` (DATE), `unit` (VARCHAR(20)), `provenance_label` (VARCHAR(40)), `source` (VARCHAR(160))
- **`p2_conservation_structures`**: `id` (INTEGER PK), `source_file` (VARCHAR(180)), `category` (VARCHAR(120)), `feature_count` (INTEGER), `valid_ap_coords` (INTEGER), `with_capacity` (INTEGER), `distinct_districts` (INTEGER), `source` (VARCHAR(200)), `provenance_label` (VARCHAR(40))
- **`p2_dataset_registry`**: `id` (INTEGER PK), `dataset_id` (VARCHAR(8)), `name` (VARCHAR(200)), `folder_name` (VARCHAR(200)), `source` (VARCHAR(250)), `source_url` (VARCHAR(500)), `file_format` (VARCHAR(120)), `module_association` (VARCHAR(100)), `geographic_coverage` (VARCHAR(160)), `observation_date` (VARCHAR(120)), `update_frequency` (VARCHAR(80)), `availability_status` (VARCHAR(24)), `validation_status` (VARCHAR(80)), `sync_method` (VARCHAR(60)), `sync_status` (VARCHAR(40)), `records_imported` (INTEGER), `data_file_count` (INTEGER), `size_mb` (FLOAT), `last_sync_at` (DATETIME), `next_sync_at` (DATETIME), `error_details` (TEXT), `notes` (TEXT), `updated_at` (DATETIME)
- **`p2_disaster_events`**: `id` (INTEGER PK), `event_id` (VARCHAR(80)), `hazard_type` (VARCHAR(100)), `event_name` (VARCHAR(240)), `start_date` (VARCHAR(40)), `end_date` (VARCHAR(40)), `alert_level` (VARCHAR(40)), `severity_summary` (TEXT), `latitude` (FLOAT), `longitude` (FLOAT), `ap_relevance` (VARCHAR(120)), `report_url` (VARCHAR(500)), `source` (VARCHAR(120)), `provenance_label` (VARCHAR(40))
- **`p2_district_environment`**: `id` (INTEGER PK), `district_id` (VARCHAR(80)), `district_name` (VARCHAR(120)), `area_sqkm` (FLOAT), `slope_mean_deg` (FLOAT), `slope_max_deg` (FLOAT), `tri_mean_m` (FLOAT), `sand_pct` (FLOAT), `silt_pct` (FLOAT), `clay_pct` (FLOAT), `soc_g_kg` (FLOAT), `ph_h2o` (FLOAT), `bulk_density_g_cm3` (FLOAT), `awc_derived` (FLOAT), `usda_texture_class` (VARCHAR(80)), `lulc_year` (INTEGER), `cropland_pct` (FLOAT), `forest_pct` (FLOAT), `builtup_pct` (FLOAT), `water_pct` (FLOAT), `bare_sparse_pct` (FLOAT), `wetland_pct` (FLOAT), `provenance_label` (VARCHAR(40))
- **`p2_district_rainfall_30d`**: `district` (TEXT PK), `obs_date` (TEXT PK), `rainfall_mm` (REAL), `tmax_c` (REAL), `tmin_c` (REAL), `rh_mean_pct` (REAL), `source` (TEXT), `provenance_label` (TEXT)
- **`p2_district_remote_sensing`**: `district_name` (TEXT PK), `soil_nitrogen_g_kg` (REAL), `et_actual_mm_yr` (REAL), `pet_mm_yr` (REAL), `et_period` (TEXT), `ndvi_mean` (REAL), `ndvi_period` (TEXT), `provenance_label` (TEXT), `sources` (TEXT)
- **`p2_gw_apt_stations`**: `id` (INTEGER PK), `apt_name` (VARCHAR(160)), `district` (VARCHAR(120)), `mandal` (VARCHAR(120)), `geology` (VARCHAR(160)), `static_water_level_mbgl` (FLOAT), `discharge_lps` (FLOAT), `provenance_label` (VARCHAR(40)), `source` (VARCHAR(160))
- **`p2_gw_district_levels`**: `id` (INTEGER PK), `district` (VARCHAR(120)), `current_mbgl` (FLOAT), `last_year_mbgl` (FLOAT), `pre_monsoon_mbgl` (FLOAT), `post_monsoon_mbgl` (FLOAT), `available_gw_tmc` (FLOAT), `snapshot_label` (VARCHAR(60)), `provenance_label` (VARCHAR(40)), `source` (VARCHAR(160))
- **`p2_ingestion_runs`**: `id` (INTEGER PK), `dataset_id` (VARCHAR(8)), `source_file` (VARCHAR(300)), `source_hash` (VARCHAR(64)), `status` (VARCHAR(24)), `rows_read` (INTEGER), `rows_inserted` (INTEGER), `rows_skipped` (INTEGER), `validation_errors` (JSON), `notes` (TEXT), `ran_at` (DATETIME)
- **`p2_irrigation_coverage`**: `id` (INTEGER PK), `district` (VARCHAR(120)), `agri_year` (VARCHAR(24)), `metric_type` (VARCHAR(40)), `canals_lakh_ha` (FLOAT), `tanks_lakh_ha` (FLOAT), `wells_lakh_ha` (FLOAT), `others_lakh_ha` (FLOAT), `total_lakh_ha` (FLOAT), `unit` (VARCHAR(40)), `provenance_label` (VARCHAR(40)), `source` (VARCHAR(200))
- **`p2_irrigation_projects`**: `id` (INTEGER PK), `project_name` (VARCHAR(220)), `category` (VARCHAR(100)), `district_location` (VARCHAR(220)), `river_source` (VARCHAR(160)), `pct_work_done` (FLOAT), `operational_status` (VARCHAR(120)), `new_ayacut_acres` (FLOAT), `stabilized_ayacut_acres` (FLOAT), `storage_capacity_tmc` (FLOAT), `frl_m` (FLOAT), `provenance_label` (VARCHAR(40)), `source` (VARCHAR(220))
- **`p2_market_prices`**: `id` (INTEGER PK), `district` (VARCHAR(120)), `market` (VARCHAR(160)), `commodity_group` (VARCHAR(100)), `commodity` (VARCHAR(140)), `variety` (VARCHAR(120)), `arrival_date` (DATE), `min_price` (FLOAT), `max_price` (FLOAT), `modal_price` (FLOAT), `unit` (VARCHAR(40)), `provenance_label` (VARCHAR(40)), `source` (VARCHAR(160))
- **`p2_mi_tanks`**: `id` (INTEGER PK), `district` (VARCHAR(120)), `total_tanks` (INTEGER), `storage_capacity_tmc` (FLOAT), `current_storage_tmc` (FLOAT), `fill_pct` (FLOAT), `last_year_storage_tmc` (FLOAT), `change_storage_tmc` (FLOAT), `tanks_full` (INTEGER), `tanks_75pct` (INTEGER), `tanks_50pct` (INTEGER), `tanks_25pct` (INTEGER), `tanks_0pct` (INTEGER), `snapshot_label` (VARCHAR(60)), `provenance_label` (VARCHAR(40)), `source` (VARCHAR(160))
- **`p2_raster_layers`**: `id` (INTEGER PK), `dataset_id` (VARCHAR(8)), `relative_path` (VARCHAR(320)), `product_name` (VARCHAR(120)), `crs` (VARCHAR(80)), `width` (INTEGER), `height` (INTEGER), `resolution_x` (FLOAT), `resolution_y` (FLOAT), `bounds_json` (JSON), `size_mb` (FLOAT), `provenance_label` (VARCHAR(40))
- **`p2_reservoirs`**: `id` (INTEGER PK), `reservoir_name` (VARCHAR(160)), `basin` (VARCHAR(120)), `district` (VARCHAR(120)), `frl_ft` (FLOAT), `gross_capacity_tmc` (FLOAT), `dead_storage_level_ft` (FLOAT), `dead_storage_tmc` (FLOAT), `current_level_ft` (FLOAT), `current_storage_tmc` (FLOAT), `flood_cushion_tmc` (FLOAT), `last_year_storage_tmc` (FLOAT), `inflow_cusecs` (FLOAT), `outflow_cusecs` (FLOAT), `observed_at_text` (VARCHAR(120)), `snapshot_label` (VARCHAR(60)), `provenance_label` (VARCHAR(40)), `source` (VARCHAR(160))
- **`p2_soil_moisture`**: `id` (INTEGER PK), `district` (VARCHAR(120)), `sm_5cm_tmc` (FLOAT), `sm_5cm_pct` (FLOAT), `sm_30cm_tmc` (FLOAT), `sm_30cm_pct` (FLOAT), `sm_100cm_tmc` (FLOAT), `sm_100cm_pct` (FLOAT), `sm_150cm_tmc` (FLOAT), `sm_150cm_pct` (FLOAT), `snapshot_label` (VARCHAR(60)), `provenance_label` (VARCHAR(40)), `source` (VARCHAR(160))
- **`p2_weather_forecasts`**: `id` (INTEGER PK), `district` (VARCHAR(120)), `district_hq` (VARCHAR(120)), `latitude` (FLOAT), `longitude` (FLOAT), `issue_date` (VARCHAR(40)), `valid_date` (DATE), `tmax_c` (FLOAT), `tmin_c` (FLOAT), `precipitation_mm` (FLOAT), `rain_prob_pct` (FLOAT), `weather_code` (INTEGER), `source` (VARCHAR(160)), `provenance_label` (VARCHAR(40)), `synced_at` (DATETIME)
- **`p2_weather_obs`**: `id` (INTEGER PK), `dataset_id` (VARCHAR(8)), `district` (VARCHAR(120)), `station_name` (VARCHAR(160)), `latitude` (FLOAT), `longitude` (FLOAT), `obs_date` (DATE), `tmax_c` (FLOAT), `tmin_c` (FLOAT), `tmean_c` (FLOAT), `rh_morning_pct` (FLOAT), `rh_evening_pct` (FLOAT), `rh_mean_pct` (FLOAT), `is_gridded` (BOOLEAN), `provenance_label` (VARCHAR(40)), `source` (VARCHAR(180))
