"""SQLAlchemy ORM models covering all AquaSentry AI entities with provenance tracking."""

from datetime import date, datetime, timezone
from typing import Optional

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class DataSource(Base):
    __tablename__ = "data_sources"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False)  # weather, groundwater, field, vision
    provider_url: Mapped[Optional[str]] = mapped_column(String(300))
    description: Mapped[Optional[str]] = mapped_column(Text)
    is_official: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Location(Base):
    __tablename__ = "locations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    state: Mapped[str] = mapped_column(String(100), default="Andhra Pradesh", nullable=False)
    district: Mapped[str] = mapped_column(String(100), default="Srikakulam", nullable=False)
    mandal: Mapped[str] = mapped_column(String(120), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    coordinate_source: Mapped[str] = mapped_column(String(200), nullable=False)
    coordinate_verified: Mapped[bool] = mapped_column(Boolean, default=True)
    lgd_code: Mapped[Optional[str]] = mapped_column(String(40))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    villages: Mapped[list["Village"]] = relationship(back_populates="location")


class Village(Base):
    __tablename__ = "villages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    location_id: Mapped[int] = mapped_column(ForeignKey("locations.id", ondelete="CASCADE"), nullable=False)
    population: Mapped[Optional[int]] = mapped_column(Integer)
    households: Mapped[Optional[int]] = mapped_column(Integer)
    primary_water_source: Mapped[Optional[str]] = mapped_column(String(120))
    notes: Mapped[Optional[str]] = mapped_column(Text)
    is_demo_scenario: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    location: Mapped["Location"] = relationship(back_populates="villages")
    water_resources: Mapped[list["WaterResource"]] = relationship(back_populates="village", cascade="all, delete-orphan")


class WaterResource(Base):
    __tablename__ = "water_resources"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    village_id: Mapped[int] = mapped_column(ForeignKey("villages.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(50), nullable=False)  # open_well, water_tank, village_pond, small_reservoir
    well_identifier: Mapped[Optional[str]] = mapped_column(String(80))
    capacity_liters: Mapped[Optional[float]] = mapped_column(Float)
    height_meters: Mapped[Optional[float]] = mapped_column(Float)
    diameter_meters: Mapped[Optional[float]] = mapped_column(Float)
    is_calibrated: Mapped[bool] = mapped_column(Boolean, default=False)
    provenance: Mapped[str] = mapped_column(String(80), default="user_entered")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    village: Mapped["Village"] = relationship(back_populates="water_resources")


class GroundwaterObservation(Base):
    __tablename__ = "groundwater_observations"
    __table_args__ = (
        UniqueConstraint("village_id", "well_id", "observation_date", "data_source", name="uq_gw_obs"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    village_id: Mapped[int] = mapped_column(ForeignKey("villages.id", ondelete="CASCADE"), nullable=False, index=True)
    well_id: Mapped[str] = mapped_column(String(80), nullable=False)
    water_level_mbgl: Mapped[float] = mapped_column(Float, nullable=False)  # metres below ground level
    unit: Mapped[str] = mapped_column(String(20), default="m bgl", nullable=False)
    observation_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    data_source: Mapped[str] = mapped_column(String(150), nullable=False)
    provenance_type: Mapped[str] = mapped_column(String(60), nullable=False)  # official_observation, user_entered, simulated_demo
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class RainfallObservation(Base):
    __tablename__ = "rainfall_observations"
    __table_args__ = (
        UniqueConstraint("village_id", "observation_date", "data_source", "record_type", name="uq_rain_obs"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    village_id: Mapped[int] = mapped_column(ForeignKey("villages.id", ondelete="CASCADE"), nullable=False, index=True)
    observation_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    rainfall_mm: Mapped[float] = mapped_column(Float, nullable=False)
    temperature_max_c: Mapped[Optional[float]] = mapped_column(Float)
    temperature_min_c: Mapped[Optional[float]] = mapped_column(Float)
    evapotranspiration_mm: Mapped[Optional[float]] = mapped_column(Float)
    humidity_pct: Mapped[Optional[float]] = mapped_column(Float)
    unit: Mapped[str] = mapped_column(String(20), default="mm", nullable=False)
    record_type: Mapped[str] = mapped_column(String(40), default="historical")  # historical, forecast, simulated_demo
    data_source: Mapped[str] = mapped_column(String(150), nullable=False)
    provenance_type: Mapped[str] = mapped_column(String(60), nullable=False)
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=False)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class WaterDemand(Base):
    __tablename__ = "water_demand"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    village_id: Mapped[int] = mapped_column(ForeignKey("villages.id", ondelete="CASCADE"), nullable=False, index=True)
    observation_date: Mapped[date] = mapped_column(Date, nullable=False)
    daily_demand_liters: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[str] = mapped_column(String(30), default="liters/day")
    sector_breakdown: Mapped[Optional[dict]] = mapped_column(JSON)
    data_source: Mapped[str] = mapped_column(String(150), default="Village Entry")
    provenance_type: Mapped[str] = mapped_column(String(60), default="user_entered")
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class WaterSupply(Base):
    __tablename__ = "water_supply"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    village_id: Mapped[int] = mapped_column(ForeignKey("villages.id", ondelete="CASCADE"), nullable=False, index=True)
    observation_date: Mapped[date] = mapped_column(Date, nullable=False)
    daily_supply_liters: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[str] = mapped_column(String(30), default="liters/day")
    supply_sources: Mapped[Optional[dict]] = mapped_column(JSON)
    data_source: Mapped[str] = mapped_column(String(150), default="Village Entry")
    provenance_type: Mapped[str] = mapped_column(String(60), default="user_entered")
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class StorageInfo(Base):
    __tablename__ = "storage_info"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    village_id: Mapped[int] = mapped_column(ForeignKey("villages.id", ondelete="CASCADE"), nullable=False, index=True)
    observation_date: Mapped[date] = mapped_column(Date, nullable=False)
    total_capacity_liters: Mapped[float] = mapped_column(Float, nullable=False)
    available_storage_liters: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[str] = mapped_column(String(20), default="liters")
    data_source: Mapped[str] = mapped_column(String(150), default="Village Entry")
    provenance_type: Mapped[str] = mapped_column(String(60), default="user_entered")
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class UploadedImage(Base):
    __tablename__ = "uploaded_images"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    village_id: Mapped[Optional[int]] = mapped_column(ForeignKey("villages.id", ondelete="SET NULL"), index=True)
    resource_id: Mapped[Optional[int]] = mapped_column(ForeignKey("water_resources.id", ondelete="SET NULL"))
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    stored_path: Mapped[str] = mapped_column(String(500), nullable=False)
    annotated_path: Mapped[Optional[str]] = mapped_column(String(500))
    content_type: Mapped[str] = mapped_column(String(50), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    width_px: Mapped[int] = mapped_column(Integer, nullable=False)
    height_px: Mapped[int] = mapped_column(Integer, nullable=False)
    observation_date: Mapped[date] = mapped_column(Date, nullable=False)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ImageAnalysisResult(Base):
    __tablename__ = "image_analysis_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    image_id: Mapped[int] = mapped_column(ForeignKey("uploaded_images.id", ondelete="CASCADE"), nullable=False, unique=True)
    village_id: Mapped[Optional[int]] = mapped_column(ForeignKey("villages.id", ondelete="SET NULL"), index=True)
    resource_type: Mapped[str] = mapped_column(String(50), nullable=False)
    resource_label: Mapped[Optional[str]] = mapped_column(String(120))
    visible_water_condition: Mapped[str] = mapped_column(String(40), nullable=False)  # Low, Moderate, High, Unsuitable / Unclear
    visible_water_coverage_pct: Mapped[Optional[float]] = mapped_column(Float)
    estimated_level_pct: Mapped[Optional[float]] = mapped_column(Float)
    is_calibrated: Mapped[bool] = mapped_column(Boolean, default=False)
    calibration_details: Mapped[Optional[dict]] = mapped_column(JSON)
    field_measurement_value: Mapped[Optional[float]] = mapped_column(Float)
    field_measurement_unit: Mapped[Optional[str]] = mapped_column(String(40))
    measurement_confidence: Mapped[str] = mapped_column(String(20), nullable=False)  # High, Medium, Low
    method_label: Mapped[str] = mapped_column(String(150), nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    limitations: Mapped[list] = mapped_column(JSON, nullable=False)
    diagnostics: Mapped[dict] = mapped_column(JSON, nullable=False)
    observation_date: Mapped[date] = mapped_column(Date, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Prediction(Base):
    __tablename__ = "predictions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    village_id: Mapped[int] = mapped_column(ForeignKey("villages.id", ondelete="CASCADE"), nullable=False, index=True)
    prediction_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    forecast_horizon_days: Mapped[int] = mapped_column(Integer, nullable=False)
    is_extended_scenario: Mapped[bool] = mapped_column(Boolean, default=False)
    method_used: Mapped[str] = mapped_column(String(120), nullable=False)
    supply_demand_gap_liters_per_day: Mapped[Optional[float]] = mapped_column(Float)
    storage_days_remaining: Mapped[Optional[float]] = mapped_column(Float)
    rainfall_recent_mm: Mapped[Optional[float]] = mapped_column(Float)
    rainfall_forecast_mm: Mapped[Optional[float]] = mapped_column(Float)
    rainfall_anomaly_pct: Mapped[Optional[float]] = mapped_column(Float)
    groundwater_latest_mbgl: Mapped[Optional[float]] = mapped_column(Float)
    groundwater_trend_mbgl_change: Mapped[Optional[float]] = mapped_column(Float)
    risk_category: Mapped[str] = mapped_column(String(30), nullable=False)
    heuristic_risk_score: Mapped[float] = mapped_column(Float, nullable=False)
    data_confidence: Mapped[str] = mapped_column(String(20), nullable=False)
    missing_data: Mapped[list] = mapped_column(JSON, nullable=False)
    data_freshness: Mapped[dict] = mapped_column(JSON, nullable=False)
    forecast_series: Mapped[list] = mapped_column(JSON, nullable=False)
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[Optional[str]] = mapped_column(Text)


class RiskAssessment(Base):
    __tablename__ = "risk_assessments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    village_id: Mapped[int] = mapped_column(ForeignKey("villages.id", ondelete="CASCADE"), nullable=False, index=True)
    prediction_id: Mapped[Optional[int]] = mapped_column(ForeignKey("predictions.id", ondelete="SET NULL"))
    risk_category: Mapped[str] = mapped_column(String(30), nullable=False)
    heuristic_score: Mapped[float] = mapped_column(Float, nullable=False)
    score_methodology: Mapped[str] = mapped_column(Text, nullable=False)
    contributing_factors: Mapped[list] = mapped_column(JSON, nullable=False)
    data_confidence: Mapped[str] = mapped_column(String(20), nullable=False)
    missing_information: Mapped[list] = mapped_column(JSON, nullable=False)
    forecast_period_label: Mapped[str] = mapped_column(String(120), nullable=False)
    recommended_action_summary: Mapped[str] = mapped_column(Text, nullable=False)
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class RecommendedIntervention(Base):
    __tablename__ = "recommended_interventions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    village_id: Mapped[Optional[int]] = mapped_column(ForeignKey("villages.id", ondelete="SET NULL"), index=True)
    action_name: Mapped[str] = mapped_column(String(150), nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    budget_inr: Mapped[float] = mapped_column(Float, nullable=False)
    estimated_cost_inr: Mapped[float] = mapped_column(Float, nullable=False)
    expected_water_savings_liters_per_day: Mapped[float] = mapped_column(Float, nullable=False)
    implementation_days: Mapped[int] = mapped_column(Integer, nullable=False)
    feasibility: Mapped[str] = mapped_column(String(30), nullable=False)
    is_user_estimate: Mapped[bool] = mapped_column(Boolean, default=True)
    selected: Mapped[bool] = mapped_column(Boolean, default=True)
    rationale: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class DataImportHistory(Base):
    __tablename__ = "data_import_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    village_id: Mapped[Optional[int]] = mapped_column(ForeignKey("villages.id", ondelete="SET NULL"))
    dataset_type: Mapped[str] = mapped_column(String(50), nullable=False)  # groundwater, rainfall, demand_supply
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    data_source: Mapped[str] = mapped_column(String(150), nullable=False)
    provenance_type: Mapped[str] = mapped_column(String(60), nullable=False)
    rows_total: Mapped[int] = mapped_column(Integer, nullable=False)
    rows_inserted: Mapped[int] = mapped_column(Integer, nullable=False)
    rows_skipped_duplicate: Mapped[int] = mapped_column(Integer, nullable=False)
    rows_rejected: Mapped[int] = mapped_column(Integer, nullable=False)
    validation_errors: Mapped[list] = mapped_column(JSON, default=list)
    imported_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class AquaLocateAnalysis(Base):
    __tablename__ = "aqualocate_analyses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    image_id: Mapped[Optional[int]] = mapped_column(ForeignKey("uploaded_images.id", ondelete="SET NULL"), index=True)
    village_id: Mapped[Optional[int]] = mapped_column(ForeignKey("villages.id", ondelete="SET NULL"), index=True)
    location_name: Mapped[str] = mapped_column(String(200), default="Target Geographical Zone")
    center_latitude: Mapped[float] = mapped_column(Float, nullable=False)
    center_longitude: Mapped[float] = mapped_column(Float, nullable=False)
    gps_source: Mapped[str] = mapped_column(String(60), default="manual_entry")  # exif_metadata, map_pin, manual_entry
    area_km: Mapped[float] = mapped_column(Float, default=1.0)
    grid_resolution: Mapped[int] = mapped_column(Integer, default=10)
    overall_potential_category: Mapped[str] = mapped_column(String(40), nullable=False)  # Very High, High, Moderate, Low, Very Low
    mean_potential_score: Mapped[float] = mapped_column(Float, nullable=False)
    high_potential_area_pct: Mapped[float] = mapped_column(Float, nullable=False)
    geological_formation: Mapped[str] = mapped_column(String(150), nullable=False)
    dominant_soil: Mapped[str] = mapped_column(String(150), nullable=False)
    terrain_elevation_range_m: Mapped[str] = mapped_column(String(100), nullable=False)
    mean_slope_degrees: Mapped[float] = mapped_column(Float, nullable=False)
    drainage_density_km_per_sqkm: Mapped[float] = mapped_column(Float, nullable=False)
    rainfall_annual_mm: Mapped[float] = mapped_column(Float, nullable=False)
    methodology: Mapped[str] = mapped_column(String(150), default="GIS AHP Multi-Criteria Weighted Overlay")
    factor_weights: Mapped[dict] = mapped_column(JSON, nullable=False)
    geojson_grid: Mapped[dict] = mapped_column(JSON, nullable=False)
    contributing_factors: Mapped[list] = mapped_column(JSON, nullable=False)
    nearby_verified_wells: Mapped[list] = mapped_column(JSON, default=list)
    data_completeness_pct: Mapped[float] = mapped_column(Float, default=95.0)
    data_sources_used: Mapped[list] = mapped_column(JSON, nullable=False)
    confidence_level: Mapped[str] = mapped_column(String(20), default="Moderate")
    scientific_limitations: Mapped[list] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    image: Mapped[Optional["UploadedImage"]] = relationship()
    observations: Mapped[list["AquaLocateObservation"]] = relationship(back_populates="analysis", cascade="all, delete-orphan")


class AquaLocateObservation(Base):
    __tablename__ = "aqualocate_observations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    analysis_id: Mapped[Optional[int]] = mapped_column(ForeignKey("aqualocate_analyses.id", ondelete="SET NULL"), index=True)
    well_id: Mapped[str] = mapped_column(String(80), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    water_level_mbgl: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[str] = mapped_column(String(20), default="m bgl")
    observation_date: Mapped[date] = mapped_column(Date, nullable=False)
    data_source: Mapped[str] = mapped_column(String(150), nullable=False)
    provenance_type: Mapped[str] = mapped_column(String(60), default="user_verified")
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    analysis: Mapped[Optional["AquaLocateAnalysis"]] = relationship(back_populates="observations")


# --- Phase 1 Dual-Portal Models (Citizen & Officer Portals; PostgreSQL/PostGIS-ready) ---

class PortalUser(Base):
    __tablename__ = "portal_users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(180), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(256), nullable=False)
    role: Mapped[str] = mapped_column(String(30), default="citizen", nullable=False)  # citizen, officer, admin
    village_id: Mapped[Optional[int]] = mapped_column(ForeignKey("villages.id", ondelete="SET NULL"))
    phone: Mapped[Optional[str]] = mapped_column(String(30))
    language: Mapped[str] = mapped_column(String(10), default="en", nullable=False)  # en, te
    notifications_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class RevokedToken(Base):
    """Stores revoked JWT/HMAC session token IDs for immediate server-side logout."""
    __tablename__ = "revoked_tokens"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    jti: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    revoked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class WaterComplaint(Base):
    __tablename__ = "water_complaints"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    ticket_id: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    village_id: Mapped[Optional[int]] = mapped_column(ForeignKey("villages.id", ondelete="SET NULL"), index=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("portal_users.id", ondelete="SET NULL"))
    reporter_name: Mapped[str] = mapped_column(String(120), nullable=False)
    reporter_phone: Mapped[Optional[str]] = mapped_column(String(30))
    category: Mapped[str] = mapped_column(String(80), nullable=False)  # pipe_leak, dry_borewell, tank_low, water_quality, canal_blockage, other
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    photo_path: Mapped[Optional[str]] = mapped_column(String(300))
    latitude: Mapped[Optional[float]] = mapped_column(Float)
    longitude: Mapped[Optional[float]] = mapped_column(Float)
    priority: Mapped[str] = mapped_column(String(20), default="medium", nullable=False)  # low, medium, high, critical
    status: Mapped[str] = mapped_column(String(30), default="received", nullable=False)  # received, assigned, in_progress, awaiting_confirmation, reopened, resolved
    officer_notes: Mapped[Optional[str]] = mapped_column(Text)
    assigned_to: Mapped[Optional[str]] = mapped_column(String(120))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class ComplaintActionDetail(Base):
    """Stores officer action taken, resolution photo, citizen confirmation, and escalation state."""

    __tablename__ = "complaint_action_details"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    complaint_id: Mapped[int] = mapped_column(ForeignKey("water_complaints.id", ondelete="CASCADE"), unique=True, index=True, nullable=False)
    action_taken: Mapped[Optional[str]] = mapped_column(Text)
    resolution_photo_path: Mapped[Optional[str]] = mapped_column(String(300))
    resolution_submitted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    citizen_confirmed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    citizen_feedback: Mapped[Optional[str]] = mapped_column(Text)
    escalated_to: Mapped[Optional[str]] = mapped_column(String(120))
    supervisor_notified_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class ComplaintStatusHistory(Base):
    """Immutable audit timeline of every complaint status change."""

    __tablename__ = "complaint_status_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    complaint_id: Mapped[int] = mapped_column(ForeignKey("water_complaints.id", ondelete="CASCADE"), index=True, nullable=False)
    old_status: Mapped[Optional[str]] = mapped_column(String(40))
    new_status: Mapped[str] = mapped_column(String(40), nullable=False)
    actor_role: Mapped[str] = mapped_column(String(30), default="system", nullable=False)  # citizen, officer, system
    actor_name: Mapped[str] = mapped_column(String(120), default="System", nullable=False)
    note: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class InAppNotification(Base):
    """Real DB-backed in-app notifications for citizens, officers, and supervisors."""

    __tablename__ = "in_app_notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    complaint_id: Mapped[Optional[int]] = mapped_column(ForeignKey("water_complaints.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("portal_users.id", ondelete="CASCADE"), index=True)
    ticket_id: Mapped[Optional[str]] = mapped_column(String(40), index=True)
    target_role: Mapped[str] = mapped_column(String(30), default="officer", nullable=False, index=True)  # citizen, officer, supervisor
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class DatasetSyncLog(Base):
    __tablename__ = "dataset_sync_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    dataset_number: Mapped[str] = mapped_column(String(10), index=True, nullable=False)
    dataset_name: Mapped[str] = mapped_column(String(180), nullable=False)
    module: Mapped[str] = mapped_column(String(60), default="common")  # aquawater, aquaground, aquaagri, common
    source_url: Mapped[Optional[str]] = mapped_column(String(500))
    fetch_method: Mapped[str] = mapped_column(String(60), default="manual_file")
    sync_status: Mapped[str] = mapped_column(String(40), default="not_synced")  # verified, pending, unavailable, blocked
    validation_status: Mapped[str] = mapped_column(String(40), default="pending")
    last_sync_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    latest_observation_date: Mapped[Optional[str]] = mapped_column(String(40))
    record_count: Mapped[Optional[int]] = mapped_column(Integer)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class SystemSetting(Base):
    __tablename__ = "system_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    key: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    value_json: Mapped[dict] = mapped_column(JSON, default=dict)
    description: Mapped[Optional[str]] = mapped_column(String(300))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
