export type ResourceType = 'open_well' | 'water_tank' | 'village_pond' | 'small_reservoir';

export interface LocationInfo {
  id: number;
  state: string;
  district: string;
  mandal: string;
  latitude: number;
  longitude: number;
  coordinate_source: string;
  coordinate_verified: boolean;
  lgd_code?: string | null;
}

export interface WaterResourceInfo {
  id: number;
  village_id: number;
  name: string;
  resource_type: ResourceType;
  well_identifier?: string | null;
  capacity_liters?: number | null;
  height_meters?: number | null;
  diameter_meters?: number | null;
  is_calibrated: boolean;
  provenance: string;
}

export interface Village {
  id: number;
  name: string;
  population?: number | null;
  households?: number | null;
  primary_water_source?: string | null;
  notes?: string | null;
  is_demo_scenario: boolean;
  created_at: string;
  location: LocationInfo;
  water_resources: WaterResourceInfo[];
}

export interface VisionAnalysisResponse {
  analysis_id: number;
  image_id: number;
  village_id?: number | null;
  resource_type: ResourceType;
  resource_label?: string | null;
  observation_date: string;
  visible_water_condition: string;
  visible_water_coverage_pct?: number | null;
  estimated_level_pct?: number | null;
  estimated_volume_liters?: number | null;
  is_calibrated: boolean;
  calibration_details: Record<string, any>;
  field_measurement_value?: number | null;
  field_measurement_unit?: string | null;
  measurement_confidence: 'High' | 'Medium' | 'Low';
  method_label: string;
  explanation: string;
  limitations: string[];
  diagnostics: Record<string, any>;
  original_url?: string | null;
  annotated_url?: string | null;
}

export interface GroundwaterResponse {
  village_id: number;
  village_name: string;
  status: 'AVAILABLE' | 'NO_VERIFIED_OBSERVATION';
  message: string;
  official_portals: { name: string; url: string }[];
  observation_count: number;
  latest_observation?: {
    id: number;
    well_id: string;
    water_level_mbgl: number;
    unit: string;
    observation_date: string;
    data_source: string;
    provenance_type: string;
    is_simulated: boolean;
  } | null;
  days_since_latest?: number | null;
  is_stale: boolean;
  contains_simulated_data: boolean;
  simulated_warning?: string | null;
  trend_direction: string;
  level_change_mbgl?: number | null;
  observations: {
    id: number;
    well_id: string;
    water_level_mbgl: number;
    unit: string;
    observation_date: string;
    data_source: string;
    provenance_type: string;
    is_simulated: boolean;
    notes?: string | null;
  }[];
}

export interface ContributingFactor {
  factor: string;
  impact: string;
  points: number;
  max_points: number;
  detail: string;
}

export interface PredictionResult {
  status?: string;
  prediction_id: number;
  village_id: number;
  village_name: string;
  prediction_date: string;
  forecast_horizon_days: number;
  actual_weather_forecast_days?: number;
  is_extended_scenario: boolean;
  horizon_note?: string;
  method_used: string;
  score_disclaimer?: string;
  risk_category: 'Low' | 'Moderate' | 'High' | 'Critical';
  heuristic_risk_score: number;
  data_confidence: 'High' | 'Medium' | 'Low';
  is_simulated: boolean;
  simulated_warning?: string | null;
  water_balance?: {
    daily_demand_liters?: number | null;
    daily_supply_liters?: number | null;
    supply_demand_gap_liters_per_day?: number | null;
    available_storage_liters?: number | null;
    total_capacity_liters?: number | null;
    storage_days_remaining?: number | null;
  };
  climate_and_groundwater?: {
    rainfall_recent_14d_mm?: number | null;
    rainfall_forecast_mm?: number | null;
    rainfall_anomaly_vs_ref_pct?: number | null;
    avg_tmax_c?: number | null;
    groundwater_latest_mbgl?: number | null;
    groundwater_trend_mbgl_change?: number | null;
    groundwater_trend_label?: string;
  };
  contributing_factors?: ContributingFactor[];
  missing_data: string[];
  weather_api_warnings?: string[];
  data_freshness: Record<string, any>;
  ml_status?: {
    eligible: boolean;
    model_used?: string | null;
    reason: string;
  };
  forecast_series: {
    day: number;
    date: string;
    rainfall_mm: number;
    temperature_max_c?: number | null;
    projected_storage_liters?: number | null;
    daily_gap_liters?: number | null;
    horizon_type: string;
    is_assumption_scenario: boolean;
  }[];
}

export type GwpCategory = 'Very High' | 'High' | 'Moderate' | 'Low' | 'Very Low';

export interface AquaLocateCellProperties {
  cell_id: string;
  row: number;
  col: number;
  gwpi_score: number;
  category: GwpCategory;
  color: string;
  center_lat: number;
  center_lon: number;
  elevation_m: number;
  slope_degrees: number;
  drainage_proximity_m: number;
  geological_sublayer: string;
  soil_type: string;
  factor_scores: {
    geology: number;
    slope: number;
    drainage: number;
    soil: number;
    rainfall: number;
    land_cover: number;
  };
  explanation: string;
}

export interface AquaLocateVerifiedWell {
  well_id: string;
  village_name: string;
  latitude: number;
  longitude: number;
  water_level_mbgl: number;
  observation_date: string;
  data_source: string;
  distance_km: number;
  is_simulated: boolean;
}

export interface AquaLocateAnalysisResponse {
  analysis_id: number;
  location_name: string;
  center_latitude: number;
  center_longitude: number;
  gps_source: 'exif_metadata' | 'map_pin' | 'manual_entry';
  area_km: number;
  grid_resolution: number;
  overall_potential_category: GwpCategory;
  overall_color?: string;
  mean_potential_score: number;
  high_potential_area_pct: number;
  category_distribution?: Record<string, { count: number; percentage: number; color: string }>;
  geological_formation: string;
  dominant_soil: string;
  terrain_elevation_range_m: string;
  mean_slope_degrees: number;
  drainage_density_km_per_sqkm: number;
  rainfall_annual_mm: number;
  methodology: string;
  factor_weights: Record<string, number>;
  geojson_grid: {
    type: string;
    bbox: number[];
    features: {
      type: string;
      id: string;
      geometry: {
        type: string;
        coordinates: number[][][];
      };
      properties: AquaLocateCellProperties;
    }[];
  };
  contributing_factors: {
    factor: string;
    weight_pct: number;
    status: string;
    detail: string;
  }[];
  nearby_verified_wells: AquaLocateVerifiedWell[];
  data_completeness_pct: number;
  data_sources_used: {
    name: string;
    category: string;
    portal_url: string;
    provenance: string;
  }[];
  confidence_level: 'High' | 'Moderate' | 'Low';
  scientific_limitations: string[];
  image_url?: string | null;
  created_at: string;
}

export interface AquaLocateObservationItem {
  id: number;
  analysis_id?: number | null;
  well_id: string;
  latitude: number;
  longitude: number;
  water_level_mbgl: number;
  unit: string;
  observation_date: string;
  data_source: string;
  provenance_type: string;
  is_verified: boolean;
  notes?: string | null;
  created_at: string;
}
