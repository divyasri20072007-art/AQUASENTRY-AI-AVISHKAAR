# AquaSentry AI — Dataset Validation Report (Phase 3)

Audit timestamp: `2026-12-24T20:00:30.641835+00:00`

## Revalidation Outcome
- **Endpoint:** `POST /api/v2/registry/revalidate`
- **Status:** `VALIDATED`
- **Datasets checked:** `30`
- **Raster layers indexed:** `100`
- **Warnings:** `None`

## Live Database Quality Checks
| Table | Metric | Verified Result |
|---|---|---|
| `p2_cgwb_wells` | Total wells / Out-of-AP or null coords / Duplicate `well_id` / Null depth | `593` / `0` / `0` / `0` |
| `p2_ap_villages` | Total villages / Distinct districts / Distinct mandals | `18026` / `29` / `688` |
| `p2_market_prices` | Total rows / Null modal price / Distinct districts / Date range | `29361` / `0` / `13` / `2015-01-01` → `2026-04-20` |
| `p2_raster_layers` | Total GeoTIFF layers indexed | `100` |

## Data Integrity Rules Enforced
1. Missing measurements are preserved as `NULL` (never silently replaced with zero).
2. Datasets `07`, `08`, and `20` are explicitly recorded as `MISSING`.
3. District-level grids and erstwhile 13-district historical data (`D21`, `D30`) are never relabeled as village-level measurements.
4. Valid extreme values (e.g., deep CGWB wells `≥15 m bgl`) are preserved.
