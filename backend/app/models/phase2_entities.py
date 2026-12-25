"""Phase 2 additive SQLAlchemy models (PostgreSQL/PostGIS-ready, strictly modular)."""

from datetime import date, datetime, timezone
from typing import Optional

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Float,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database.session import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class DatasetRegistry(Base):
    """Central dataset registry supporting future datasets without schema redesign."""

    __tablename__ = "p2_dataset_registry"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    dataset_id: Mapped[str] = mapped_column(String(8), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    folder_name: Mapped[str] = mapped_column(String(200), nullable=False)
    source: Mapped[str] = mapped_column(String(250), default="Unknown")
    source_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    file_format: Mapped[str] = mapped_column(String(120), default="Mixed")
    module_association: Mapped[str] = mapped_column(String(100), default="common", index=True)
    geographic_coverage: Mapped[str] = mapped_column(String(160), default="Andhra Pradesh")
    observation_date: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    update_frequency: Mapped[str] = mapped_column(String(80), default="Periodic")
    availability_status: Mapped[str] = mapped_column(String(24), default="MISSING", index=True)
    validation_status: Mapped[str] = mapped_column(String(80), default="Pending")
    sync_method: Mapped[str] = mapped_column(String(60), default="MANUAL_DOWNLOAD")
    sync_status: Mapped[str] = mapped_column(String(40), default="NOT_SYNCED")
    records_imported: Mapped[int] = mapped_column(Integer, default=0)
    data_file_count: Mapped[int] = mapped_column(Integer, default=0)
    size_mb: Mapped[float] = mapped_column(Float, default=0.0)
    last_sync_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    next_sync_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    error_details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)


class IngestionRun(Base):
    """Audit trail per ETL import run — prevents duplicate imports via source_hash."""

    __tablename__ = "p2_ingestion_runs"
    __table_args__ = (UniqueConstraint("dataset_id", "source_file", "source_hash", name="uq_p2_ingest_hash"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    dataset_id: Mapped[str] = mapped_column(String(8), nullable=False, index=True)
    source_file: Mapped[str] = mapped_column(String(300), nullable=False)
    source_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False)  # success | partial | skipped | failed
    rows_read: Mapped[int] = mapped_column(Integer, default=0)
    rows_inserted: Mapped[int] = mapped_column(Integer, default=0)
    rows_skipped: Mapped[int] = mapped_column(Integer, default=0)
    validation_errors: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    ran_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class APDistrict(Base):
    """Harmonized Andhra Pradesh 26-district reference boundary metadata."""

    __tablename__ = "p2_ap_districts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    district_id: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    district_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    centroid_lat: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    centroid_lon: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    area_sqkm: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    boundary_year: Mapped[str] = mapped_column(String(40), default="2022-2024 (26 districts)")
    source: Mapped[str] = mapped_column(String(160), default="00_AP_Boundaries/ap_26_districts.geojson")


class APVillageIndex(Base):
    """Andhra Pradesh 18,395-village administrative search index."""

    __tablename__ = "p2_ap_villages"
    __table_args__ = (Index("ix_p2_ap_villages_dist_mandal", "district_name", "mandal_name"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    village_key: Mapped[str] = mapped_column(String(180), unique=True, nullable=False)
    village_name: Mapped[str] = mapped_column(String(140), nullable=False, index=True)
    mandal_name: Mapped[str] = mapped_column(String(140), nullable=False, index=True)
    district_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    source: Mapped[str] = mapped_column(String(160), default="00_AP_Boundaries/ap_villages_search_index.csv")


class APReservoirSnapshot(Base):
    """Dataset 02 — APWRIMS Reservoir Details snapshot."""

    __tablename__ = "p2_reservoirs"
    __table_args__ = (UniqueConstraint("reservoir_name", "district", "snapshot_label", name="uq_p2_reservoir_snap"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    reservoir_name: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    basin: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    district: Mapped[Optional[str]] = mapped_column(String(120), nullable=True, index=True)
    frl_ft: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    gross_capacity_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    dead_storage_level_ft: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    dead_storage_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    current_level_ft: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    current_storage_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    flood_cushion_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    last_year_storage_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    inflow_cusecs: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    outflow_cusecs: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    observed_at_text: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    snapshot_label: Mapped[str] = mapped_column(String(60), default="2026-12-20")
    provenance_label: Mapped[str] = mapped_column(String(40), default="Measured")
    source: Mapped[str] = mapped_column(String(160), default="Dataset 02 — APWRIMS")


class APMITankDistrict(Base):
    """Dataset 03 — APWRIMS district-wise Minor Irrigation tank fill report."""

    __tablename__ = "p2_mi_tanks"
    __table_args__ = (UniqueConstraint("district", "snapshot_label", name="uq_p2_mitank_snap"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    district: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    total_tanks: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    storage_capacity_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    current_storage_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    fill_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    last_year_storage_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    change_storage_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    tanks_full: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    tanks_75pct: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    tanks_50pct: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    tanks_25pct: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    tanks_0pct: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    snapshot_label: Mapped[str] = mapped_column(String(60), default="2026-12-20")
    provenance_label: Mapped[str] = mapped_column(String(40), default="Official estimate")
    source: Mapped[str] = mapped_column(String(160), default="Dataset 03 — APWRIMS")


class APGroundwaterDistrict(Base):
    """Dataset 04 — APWRIMS district real-time average groundwater levels (m bgl)."""

    __tablename__ = "p2_gw_district_levels"
    __table_args__ = (UniqueConstraint("district", "snapshot_label", name="uq_p2_gw_dist_snap"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    district: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    current_mbgl: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    last_year_mbgl: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pre_monsoon_mbgl: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    post_monsoon_mbgl: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    available_gw_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    snapshot_label: Mapped[str] = mapped_column(String(60), default="2026-12-20")
    provenance_label: Mapped[str] = mapped_column(String(40), default="Measured")
    source: Mapped[str] = mapped_column(String(160), default="Dataset 04 — APWRIMS")


class APGroundwaterAPT(Base):
    """Dataset 04 — Aquifer Performance Test (APT) stations."""

    __tablename__ = "p2_gw_apt_stations"
    __table_args__ = (UniqueConstraint("apt_name", "district", name="uq_p2_apt"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    apt_name: Mapped[str] = mapped_column(String(160), nullable=False)
    district: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    mandal: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    geology: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    static_water_level_mbgl: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    discharge_lps: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    provenance_label: Mapped[str] = mapped_column(String(40), default="Measured")
    source: Mapped[str] = mapped_column(String(160), default="Dataset 04 — APWRIMS APT")


class APSoilMoistureDistrict(Base):
    """Dataset 05 — APWRIMS district soil moisture at 5/30/100/150 cm depths."""

    __tablename__ = "p2_soil_moisture"
    __table_args__ = (UniqueConstraint("district", "snapshot_label", name="uq_p2_soil_moist"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    district: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    sm_5cm_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    sm_5cm_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    sm_30cm_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    sm_30cm_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    sm_100cm_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    sm_100cm_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    sm_150cm_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    sm_150cm_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    snapshot_label: Mapped[str] = mapped_column(String(60), default="2026-12-20")
    provenance_label: Mapped[str] = mapped_column(String(40), default="Model estimate")
    source: Mapped[str] = mapped_column(String(160), default="Dataset 05 — APWRIMS")


class APConservationSummary(Base):
    """Dataset 06 — APWRIMS water conservation structures summary."""

    __tablename__ = "p2_conservation_structures"
    __table_args__ = (UniqueConstraint("category", "source_file", name="uq_p2_cons_cat"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    source_file: Mapped[str] = mapped_column(String(180), nullable=False)
    category: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    feature_count: Mapped[int] = mapped_column(Integer, default=0)
    valid_ap_coords: Mapped[int] = mapped_column(Integer, default=0)
    with_capacity: Mapped[int] = mapped_column(Integer, default=0)
    distinct_districts: Mapped[int] = mapped_column(Integer, default=0)
    source: Mapped[str] = mapped_column(String(200), default="Dataset 06 — APWRIMS WFS")
    provenance_label: Mapped[str] = mapped_column(String(40), default="Official estimate")


class APIrrigationProject(Base):
    """Dataset 09 — Major & Medium irrigation projects in Andhra Pradesh."""

    __tablename__ = "p2_irrigation_projects"
    __table_args__ = (UniqueConstraint("project_name", "category", name="uq_p2_irr_proj"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    project_name: Mapped[str] = mapped_column(String(220), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(100), default="Major Irrigation")
    district_location: Mapped[Optional[str]] = mapped_column(String(220), nullable=True)
    river_source: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    pct_work_done: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    operational_status: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    new_ayacut_acres: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    stabilized_ayacut_acres: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    storage_capacity_tmc: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    frl_m: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    provenance_label: Mapped[str] = mapped_column(String(40), default="Official estimate")
    source: Mapped[str] = mapped_column(String(220), default="Dataset 09 — AP Socio-Economic Survey 2024-25")


class APDistrictEnvironment(Base):
    """Datasets 11, 14, 17 — District terrain, soil properties & LULC stats (26 districts)."""

    __tablename__ = "p2_district_environment"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    district_id: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    district_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    # Dataset 11 Terrain
    area_sqkm: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    slope_mean_deg: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    slope_max_deg: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    tri_mean_m: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    # Dataset 14 SoilGrids 2.0 (250 m) — Note: EC, P, K are genuinely Unavailable
    sand_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    silt_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    clay_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    soc_g_kg: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    ph_h2o: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    bulk_density_g_cm3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    awc_derived: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    usda_texture_class: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    # Dataset 17 LULC (ESA WorldCover 2021/2020)
    lulc_year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    cropland_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    forest_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    builtup_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    water_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    bare_sparse_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    wetland_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    provenance_label: Mapped[str] = mapped_column(String(40), default="Model estimate")


class APAquiferUnit(Base):
    """Dataset 18 — CGWB Major Aquifers & Groundwater Resource Assessment units."""

    __tablename__ = "p2_aquifer_units"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    aquifer_code: Mapped[Optional[str]] = mapped_column(String(40), nullable=True, index=True)
    aquifer_name: Mapped[str] = mapped_column(String(160), nullable=False)
    aquifer_system: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    aquifer_type: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    depth_zone_m: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    yield_m3_per_day: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    transmissivity_m2_day: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    source: Mapped[str] = mapped_column(String(160), default="Dataset 18 — CGWB Major Aquifers")


class APCGWBWell(Base):
    """Dataset 29 — 593 Official CGWB Monitoring Wells (January 2026)."""

    __tablename__ = "p2_cgwb_wells"
    __table_args__ = (UniqueConstraint("well_id", "observation_date", name="uq_p2_cgwb_well_date"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    well_id: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    well_name: Mapped[str] = mapped_column(String(160), nullable=False)
    well_type: Mapped[str] = mapped_column(String(120), default="Official CGWB Monitoring Well (NHS)")
    district: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    mandal: Mapped[Optional[str]] = mapped_column(String(120), nullable=True, index=True)
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    water_level_mbgl: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    observation_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    unit: Mapped[str] = mapped_column(String(20), default="m bgl")
    provenance_label: Mapped[str] = mapped_column(String(40), default="Measured")
    source: Mapped[str] = mapped_column(String(160), default="Dataset 29 — CGWB January 2026 PDF")


class APMarketPrice(Base):
    """Dataset 21 — Andhra Pradesh Agricultural Market Prices (Agmarknet)."""

    __tablename__ = "p2_market_prices"
    __table_args__ = (
        UniqueConstraint("district", "market", "commodity", "variety", "arrival_date", name="uq_p2_mkt_price"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    district: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    market: Mapped[str] = mapped_column(String(160), nullable=False)
    commodity_group: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    commodity: Mapped[str] = mapped_column(String(140), nullable=False, index=True)
    variety: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    arrival_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True, index=True)
    min_price: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    max_price: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    modal_price: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    unit: Mapped[str] = mapped_column(String(40), default="INR per Quintal")
    provenance_label: Mapped[str] = mapped_column(String(40), default="Measured")
    source: Mapped[str] = mapped_column(String(160), default="Dataset 21 — Agmarknet")


class APIrrigationCoverage(Base):
    """Dataset 22 — District-wise Net & Gross Irrigated Area by Source (2023-24)."""

    __tablename__ = "p2_irrigation_coverage"
    __table_args__ = (UniqueConstraint("district", "agri_year", "metric_type", name="uq_p2_irr_cov"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    district: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    agri_year: Mapped[str] = mapped_column(String(24), nullable=False)
    metric_type: Mapped[str] = mapped_column(String(40), nullable=False)  # Net Irrigated Area | Gross Irrigated Area
    canals_lakh_ha: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    tanks_lakh_ha: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    wells_lakh_ha: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    others_lakh_ha: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    total_lakh_ha: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    unit: Mapped[str] = mapped_column(String(40), default="Lakh Hectares")
    provenance_label: Mapped[str] = mapped_column(String(40), default="Official estimate")
    source: Mapped[str] = mapped_column(String(200), default="Dataset 22 — AP Socio-Economic Survey 2024-25")


class APWeatherDailySummary(Base):
    """Datasets 24 & 25 — Recent daily station/district temperature & RH observations."""

    __tablename__ = "p2_weather_obs"
    __table_args__ = (UniqueConstraint("dataset_id", "district", "station_name", "obs_date", name="uq_p2_wx_obs"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    dataset_id: Mapped[str] = mapped_column(String(8), nullable=False, index=True)
    district: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    station_name: Mapped[str] = mapped_column(String(160), nullable=False)
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    obs_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    tmax_c: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    tmin_c: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    tmean_c: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    rh_morning_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    rh_evening_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    rh_mean_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    is_gridded: Mapped[bool] = mapped_column(Boolean, default=False)
    provenance_label: Mapped[str] = mapped_column(String(40), default="Measured")
    source: Mapped[str] = mapped_column(String(180), default="NOAA NCEI GHCNh / NASA POWER")


class APWeatherForecast(Base):
    """Dataset 26 — District 7-day weather forecasts (Open-Meteo live sync & seed)."""

    __tablename__ = "p2_weather_forecasts"
    __table_args__ = (UniqueConstraint("district", "valid_date", name="uq_p2_wx_fc"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    district: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    district_hq: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    issue_date: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    valid_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    tmax_c: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    tmin_c: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    precipitation_mm: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    rain_prob_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    weather_code: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    source: Mapped[str] = mapped_column(String(160), default="Open-Meteo API")
    provenance_label: Mapped[str] = mapped_column(String(40), default="Model estimate")
    synced_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class APDisasterEvent(Base):
    """Dataset 28 — Historical & live GDACS / GLIDE flood, cyclone & drought events."""

    __tablename__ = "p2_disaster_events"
    __table_args__ = (UniqueConstraint("event_id", "source", name="uq_p2_disaster"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    event_id: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    hazard_type: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    event_name: Mapped[str] = mapped_column(String(240), nullable=False)
    start_date: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    end_date: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    alert_level: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    severity_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    ap_relevance: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    report_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    source: Mapped[str] = mapped_column(String(120), default="GDACS")
    provenance_label: Mapped[str] = mapped_column(String(40), default="Official estimate")


class APCensus2011(Base):
    """Dataset 30 — Census 2011 AP district/mandal population (explicitly 2011 ONLY)."""

    __tablename__ = "p2_census_2011"
    __table_args__ = (UniqueConstraint("district_code", "mandal_code", name="uq_p2_census"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    census_year: Mapped[int] = mapped_column(Integer, default=2011)
    district_code: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    district_name_2011: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    mandal_code: Mapped[str] = mapped_column(String(20), nullable=False, default="TOTAL")
    mandal_name: Mapped[str] = mapped_column(String(120), nullable=False, default="District Total")
    households: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    total_population: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    male_population: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    female_population: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    rural_population: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    provenance_label: Mapped[str] = mapped_column(String(40), default="Official estimate")
    source: Mapped[str] = mapped_column(String(180), default="Census of India 2011 PCA")


class APRasterLayer(Base):
    """Metadata catalog for GeoTIFF scientific rasters (DEM, Slope, Soil, ET, NDVI)."""

    __tablename__ = "p2_raster_layers"
    __table_args__ = (UniqueConstraint("dataset_id", "relative_path", name="uq_p2_raster"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    dataset_id: Mapped[str] = mapped_column(String(8), nullable=False, index=True)
    relative_path: Mapped[str] = mapped_column(String(320), nullable=False)
    product_name: Mapped[str] = mapped_column(String(120), nullable=False)
    crs: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    width: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    height: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    resolution_x: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    resolution_y: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    bounds_json: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    size_mb: Mapped[float] = mapped_column(Float, default=0.0)
    provenance_label: Mapped[str] = mapped_column(String(40), default="Model estimate")


class APDistrictRemoteSensing(Base):
    """Real 26-district zonal means extracted from GeoTIFFs (D14 N, D23 ET/PET, D27 NDVI)."""

    __tablename__ = "p2_district_remote_sensing"

    district_name: Mapped[str] = mapped_column(String(120), primary_key=True)
    soil_nitrogen_g_kg: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    et_actual_mm_yr: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pet_mm_yr: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    et_period: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    ndvi_mean: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    ndvi_period: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    provenance_label: Mapped[str] = mapped_column(String(40), default="Model estimate")
    sources: Mapped[Optional[str]] = mapped_column(String(250), nullable=True)


class APDistrictRainfall30d(Base):
    """Past 30-day gridded daily rainfall/temp/RH per AP district (Open-Meteo ERA5/IFS)."""

    __tablename__ = "p2_district_rainfall_30d"

    district: Mapped[str] = mapped_column(String(120), primary_key=True)
    obs_date: Mapped[str] = mapped_column(String(20), primary_key=True)
    rainfall_mm: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    tmax_c: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    tmin_c: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    rh_mean_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    source: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    provenance_label: Mapped[str] = mapped_column(String(40), default="Model estimate")
