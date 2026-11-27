"""Pydantic v2 request and response schemas for AquaSentry AI."""

from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator


ResourceType = Literal["open_well", "water_tank", "village_pond", "small_reservoir"]
ProvenanceType = Literal[
    "official_observation",
    "user_entered",
    "weather_api_estimate",
    "weather_api_forecast",
    "simulated_demo",
]


class LocationOut(BaseModel):
    id: int
    state: str
    district: str
    mandal: str
    latitude: float
    longitude: float
    coordinate_source: str
    coordinate_verified: bool
    lgd_code: Optional[str] = None

    model_config = {"from_attributes": True}


class WaterResourceCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    resource_type: ResourceType
    well_identifier: Optional[str] = Field(None, max_length=80)
    capacity_liters: Optional[float] = Field(None, gt=0)
    height_meters: Optional[float] = Field(None, gt=0)
    diameter_meters: Optional[float] = Field(None, gt=0)
    is_calibrated: bool = False


class WaterResourceOut(WaterResourceCreate):
    id: int
    village_id: int
    provenance: str
    created_at: datetime

    model_config = {"from_attributes": True}


class VillageCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    state: str = Field("Andhra Pradesh", min_length=2, max_length=100)
    district: str = Field("Srikakulam", min_length=2, max_length=100)
    mandal: str = Field(..., min_length=2, max_length=120)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    coordinate_source: str = Field("User Entered / Verified Survey", min_length=3, max_length=200)
    coordinate_verified: bool = True
    lgd_code: Optional[str] = Field(None, max_length=40)
    population: Optional[int] = Field(None, gt=0)
    households: Optional[int] = Field(None, gt=0)
    primary_water_source: Optional[str] = Field(None, max_length=120)
    notes: Optional[str] = None


class VillageOut(BaseModel):
    id: int
    name: str
    population: Optional[int] = None
    households: Optional[int] = None
    primary_water_source: Optional[str] = None
    notes: Optional[str] = None
    is_demo_scenario: bool
    created_at: datetime
    location: LocationOut
    water_resources: List[WaterResourceOut] = []

    model_config = {"from_attributes": True}


class WaterProfileUpdate(BaseModel):
    observation_date: date
    daily_demand_liters: float = Field(..., gt=0)
    daily_supply_liters: float = Field(..., ge=0)
    total_capacity_liters: Optional[float] = Field(None, gt=0)
    available_storage_liters: Optional[float] = Field(None, ge=0)
    data_source: str = Field("Village Field Entry", min_length=2, max_length=150)
    is_simulated: bool = False

    @field_validator("available_storage_liters")
    @classmethod
    def check_storage_bounds(cls, v: Optional[float], info) -> Optional[float]:
        cap = info.data.get("total_capacity_liters")
        if v is not None and cap is not None and v > cap:
            raise ValueError("Available storage cannot exceed total capacity.")
        return v


class GroundwaterMeasurementCreate(BaseModel):
    village_id: int
    well_id: str = Field(..., min_length=2, max_length=80)
    water_level_mbgl: float = Field(..., ge=0.0, le=300.0, description="Metres below ground level (m bgl)")
    observation_date: date
    data_source: str = Field(..., min_length=2, max_length=150)
    provenance_type: Literal["official_observation", "user_entered", "simulated_demo"] = "user_entered"
    is_simulated: bool = False
    notes: Optional[str] = None

    @field_validator("observation_date")
    @classmethod
    def not_far_future(cls, v: date) -> date:
        if v > date.today():
            raise ValueError("Groundwater observation date cannot be in the future.")
        return v


class GroundwaterMeasurementOut(BaseModel):
    id: int
    village_id: int
    well_id: str
    water_level_mbgl: float
    unit: str
    observation_date: date
    data_source: str
    provenance_type: str
    is_simulated: bool
    notes: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class PredictionRunRequest(BaseModel):
    village_id: int
    forecast_days: int = Field(7, ge=1, le=30)
    daily_demand_liters: Optional[float] = Field(None, gt=0)
    daily_supply_liters: Optional[float] = Field(None, ge=0)
    available_storage_liters: Optional[float] = Field(None, ge=0)
    total_capacity_liters: Optional[float] = Field(None, gt=0)
    use_cached_weather_if_offline: bool = False
    assume_dry_extended_scenario: bool = False
    try_ml_if_eligible: bool = True


class InterventionItemInput(BaseModel):
    action_name: str = Field(..., min_length=2, max_length=150)
    category: str = Field(..., min_length=2, max_length=80)
    estimated_cost_inr: float = Field(..., ge=0)
    expected_water_savings_liters_per_day: float = Field(..., ge=0)
    implementation_days: int = Field(..., ge=1, le=365)
    feasibility: Literal["High", "Medium", "Low"] = "High"
    is_user_estimate: bool = True
    notes: Optional[str] = None


class InterventionOptimizeRequest(BaseModel):
    village_id: Optional[int] = None
    available_budget_inr: float = Field(..., ge=0)
    daily_deficit_liters: Optional[float] = Field(None, ge=0)
    custom_actions: List[InterventionItemInput] = []
    include_standard_catalog: bool = True


class VisionCompareRequest(BaseModel):
    baseline_analysis_id: int
    followup_analysis_id: int


class DemoScenarioRequest(BaseModel):
    scenario: Literal["normal_sufficient", "reduced_rainfall_high_demand"]


class AquaLocateObservationCreate(BaseModel):
    analysis_id: Optional[int] = None
    well_id: str = Field(..., min_length=2, max_length=80)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    water_level_mbgl: float = Field(..., ge=0.0, le=300.0)
    observation_date: str = Field(..., min_length=10, max_length=10)
    data_source: str = Field(..., min_length=2, max_length=150)
    provenance_type: str = "user_verified"
    notes: Optional[str] = None


class AquaLocateObservationOut(BaseModel):
    id: int
    analysis_id: Optional[int] = None
    well_id: str
    latitude: float
    longitude: float
    water_level_mbgl: float
    unit: str
    observation_date: date
    data_source: str
    provenance_type: str
    is_verified: bool
    notes: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}
