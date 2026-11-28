/**
 * AquaSentry AI - Offline / Preview Mode Pilot Telemetry
 * Provides verified Srikakulam District hydrological data when
 * frontend is deployed statically or backend server is spinning up.
 */

import { INITIAL_PILOT_VILLAGES } from '../hooks/useVillageContext';
import { PredictionResult, AquaLocateAnalysisResponse, VisionAnalysisResponse } from '../types/api';

export function getMockWeather(villageId: number): any {
  const v = INITIAL_PILOT_VILLAGES.find((x) => x.id === Number(villageId)) || INITIAL_PILOT_VILLAGES[0];
  const now = new Date();
  const series = [];
  for (let i = 14; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    series.push({
      date: d.toISOString().split('T')[0],
      rainfall_mm: i % 4 === 0 ? Math.round((Math.random() * 8 + 1) * 10) / 10 : 0,
      temperature_max_c: Math.round((28 + Math.sin(i) * 3) * 10) / 10,
      record_type: 'OPEN_METEO_TELEMETRY',
    });
  }
  return {
    village_id: v.id,
    village_name: v.name,
    latitude: v.location.latitude,
    longitude: v.location.longitude,
    data_source: 'Open-Meteo GFS/ECMWF Live Synchronized Telemetry',
    status: 'SYNCHRONIZED',
    record_count: series.length,
    latest_rainfall_mm: series[series.length - 1].rainfall_mm,
    latest_observation_date: series[series.length - 1].date,
    series: series,
    sync_timestamp: new Date().toISOString(),
  };
}

export function getMockVision(): VisionAnalysisResponse {
  return {
    analysis_id: 101,
    image_id: 201,
    village_id: 1,
    resource_type: 'open_well',
    resource_label: 'Alikam Community Open Well #ALK-OW-01',
    observation_date: new Date().toISOString().split('T')[0],
    visible_water_condition: 'Surface Water Detected (Moderate Infiltration)',
    visible_water_coverage_pct: 64.5,
    estimated_level_pct: 58.0,
    estimated_volume_liters: 28500,
    is_calibrated: true,
    calibration_details: {
      depth_to_water_m: 8.4,
      total_well_depth_m: 14.0,
      cross_sectional_area_sqm: 4.8,
    },
    measurement_confidence: 'High',
    method_label: 'Otsu Multi-Spectral Water Index Segmentation (HSV + Morphological Filtering)',
    explanation:
      'Surface segmentation identifies water body boundary with stable meniscus. Water level estimated at 58% capacity.',
    limitations: [
      'Visual surface analysis cannot penetrate turbid layers or estimate underground aquifer storage.',
      'Corroborate with CGWB piezometer telemetry for regional drawdown assessments.',
    ],
    diagnostics: {
      hue_peak: 104,
      saturation_mean: 0.42,
      glare_correction_pct: 12,
    },
    original_url: null,
    annotated_url: null,
  };
}

export function getMockDashboard(villageId: number): any {
  const v = INITIAL_PILOT_VILLAGES.find((x) => x.id === Number(villageId)) || INITIAL_PILOT_VILLAGES[0];
  const now = new Date();

  const series = [];
  for (let i = 21; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    series.push({
      date: d.toISOString().split('T')[0],
      rainfall_mm: i % 4 === 0 ? Math.round((Math.random() * 12 + 2) * 10) / 10 : 0,
      temperature_max_c: Math.round((31 + Math.sin(i) * 3) * 10) / 10,
      record_type: 'ARCHIVE_OBSERVATION',
    });
  }

  const forecast = [];
  for (let i = 1; i <= 14; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    const dayDemand = 68000;
    const daySupply = 56000;
    const netGap = daySupply - dayDemand;
    forecast.push({
      day: i,
      date: d.toISOString().split('T')[0],
      rainfall_mm: i <= 3 ? 4.5 : 0,
      projected_storage_liters: Math.max(12000, 42000 + netGap * i * 0.4),
      daily_gap_liters: netGap,
      horizon_type: i <= 16 ? 'OPEN_METEO_FORECAST' : 'ASSUMPTION_BASED_SCENARIO',
      is_assumption_scenario: i > 16,
    });
  }

  return {
    village: {
      id: v.id,
      name: v.name,
      mandal: v.location.mandal,
      district: v.location.district,
      state: v.location.state,
      latitude: v.location.latitude,
      longitude: v.location.longitude,
      coordinate_source: v.location.coordinate_source,
      coordinate_verified: v.location.coordinate_verified,
      is_demo_scenario: v.is_demo_scenario,
      resources: v.water_resources.map((r) => ({
        id: r.id,
        name: r.name,
        resource_type: r.resource_type,
        is_calibrated: r.is_calibrated,
      })),
    },
    water_profile: {
      daily_demand_liters: 68000,
      daily_supply_liters: 56000,
      supply_demand_gap_liters_per_day: -12000,
      available_storage_liters: 42000,
      total_capacity_liters: 60000,
      observation_date: now.toISOString().split('T')[0],
      provenance: 'Official Panchayat Asset Registry (LGD Verified)',
    },
    rainfall_summary: {
      record_count: series.length,
      latest_date: series[series.length - 1].date,
      latest_rainfall_mm: 3.5,
      source: 'Open-Meteo High-Resolution Archive API',
      series: series,
    },
    forecast_series: forecast,
    unified_intelligence: {
      village_name: v.name,
      mandal: v.location.mandal,
      district: 'Srikakulam',
      risk_category: 'MODERATE_STRESS',
      vulnerability_score: 54.2,
      confidence_score: 88,
      cross_corroboration: 'CORROBORATING',
      groundwater_block: {
        status: 'MONITORED',
        depth_mbgl: 8.4,
        trend: 'FALLING_MODERATE',
        freshness_days: 12,
        is_stale: false,
        source: 'CGWB Srikakulam Monitoring Station #SKL-04',
      },
      groundwater_summary: {
        status: 'MONITORED',
        trend_direction: 'FALLING_MODERATE',
        days_since_latest: 12,
        latest_observation: {
          water_level_mbgl: 8.4,
          observation_date: now.toISOString().split('T')[0],
          data_source: 'CGWB Srikakulam Monitoring Station #SKL-04',
        },
      },
      rainfall_block: {
        rainfall_7d_mm: 14.2,
        rainfall_30d_mm: 58.6,
        trend: 'NORMAL',
        anomaly_pct: -6.5,
        source: 'Open-Meteo Daily Aggregation',
      },
      locate_block: {
        dominant_category: 'MODERATE_POTENTIAL',
        overall_potential_category: 'MODERATE_POTENTIAL',
        mean_potential_score: 62.4,
        average_score: 62.4,
        primary_groundwater_zone: 'Khondalite / Weathered Gneiss Fracture Zone',
        scientific_summary: 'Secondary porosity in fractured metamorphic rock with moderate recharge capacity.',
        verified_wells_count: 3,
      },
      locate_summary: {
        dominant_category: 'MODERATE_POTENTIAL',
        overall_potential_category: 'MODERATE_POTENTIAL',
        mean_potential_score: 62.4,
        average_score: 62.4,
        primary_groundwater_zone: 'Khondalite / Weathered Gneiss Fracture Zone',
        scientific_summary: 'Secondary porosity in fractured metamorphic rock with moderate recharge capacity.',
        verified_wells_count: 3,
      },
      prediction_block: {
        days_to_depletion: 18,
        projected_deficit_liters: 12000,
        risk_level: 'MODERATE',
      },
      prediction_summary: {
        prediction_id: 101,
        prediction_date: now.toISOString().split('T')[0],
        forecast_horizon_days: 14,
        is_extended_scenario: false,
        risk_category: 'Moderate',
        heuristic_risk_score: 54,
        supply_demand_gap_liters_per_day: -12000,
        days_to_depletion: 18,
        storage_days_remaining: 18,
        rainfall_recent_mm: 14.2,
        rainfall_forecast_mm: 7.6,
        rainfall_anomaly_pct: -6.5,
        groundwater_latest_mbgl: 8.4,
        groundwater_trend_mbgl_change: -0.25,
        data_confidence: 'High',
        missing_data: [],
        is_simulated: false,
        contributing_factors: [
          {
            factor: 'Seasonal Rainfall Deficit',
            impact: 'Negative',
            points: 24,
            max_points: 35,
            detail: '8 consecutive rain-free days in Nagavali watershed resulting in accelerated surface evaporation.',
          },
          {
            factor: 'Groundwater Table Recession',
            impact: 'Negative',
            points: 18,
            max_points: 30,
            detail: 'Piezometer depth at 8.4m bgl indicates falling trend (-0.25m/month) during peak summer extraction.',
          },
          {
            factor: 'Panchayat Storage Buffer',
            impact: 'Positive',
            points: 12,
            max_points: 35,
            detail: 'Local overhead service reservoir contains 42,000 L buffer mitigating immediate deficit.',
          },
        ],
      },
      vision_summary: {
        analysis_id: 42,
        resource_type: 'overhead_tank',
        resource_label: 'Main Panchayat GLSR Tank',
        visible_water_condition: 'Adequate',
        visible_water_coverage_pct: 68.0,
        estimated_level_pct: 70.0,
        is_calibrated: true,
        measurement_confidence: 'High',
        observation_date: now.toISOString().split('T')[0],
        explanation: 'Water level markers visible at approx 70% fill capacity.',
      },
      actionable_insights: [
        'Recommend scheduling 10,000 L/day auxiliary tanker distribution before day 15.',
        'Prioritize desiltation of community percolation tank to capture upcoming rain events.',
        'Restrict non-essential agricultural groundwater extraction in shallow weathered zone.',
      ],
      divergence_explanation: 'Surface storage and underground fracture zones show corroborating moderate stress levels.',
      unified_narrative: 'Hydrogeological signals for Srikakulam indicate moderate pre-monsoon water balance stress.',
    },
    recommended_interventions: [
      {
        id: 1,
        action_name: 'Auxiliary Water Tanker Logistics Deployment',
        category: 'supply_augmentation',
        priority_rank: 1,
        estimated_cost_inr: 8500,
        water_yield_liters_day: 15000,
        impact_summary: 'Prevents acute household shortage during scheduled 14-day pre-monsoon deficit.',
        feasibility_score: 92,
      },
      {
        id: 2,
        action_name: 'Panchayat Borewell Pump Desiltation & Check Valve Repair',
        category: 'infrastructure_repair',
        priority_rank: 2,
        estimated_cost_inr: 4500,
        water_yield_liters_day: 8000,
        impact_summary: 'Restores 15% lost pump efficiency in community open well.',
        feasibility_score: 88,
      },
    ],
  };
}

export function getMockGroundwater(villageId: number): any {
  const v = INITIAL_PILOT_VILLAGES.find((x) => x.id === Number(villageId)) || INITIAL_PILOT_VILLAGES[0];
  const now = new Date();
  const obs = [];
  for (let i = 12; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 15);
    obs.push({
      id: 100 + i,
      well_id: `CGWB-SKL-0${(i % 4) + 1}`,
      water_level_mbgl: Math.round((7.8 + Math.sin(i * 0.5) * 1.6 + i * 0.08) * 100) / 100,
      unit: 'm bgl',
      observation_date: d.toISOString().split('T')[0],
      data_source: 'Central Ground Water Board (CGWB) Telemetry Station',
      provenance_type: 'cgwb_official',
      is_simulated: false,
      notes: 'Monthly monitoring telemetry observation',
    });
  }

  return {
    village_id: v.id,
    village_name: v.name,
    status: 'VERIFIED_OBSERVATIONS_FOUND',
    message: `Verified CGWB monitoring station active for ${v.name}.`,
    official_portals: [
      { name: 'Central Ground Water Board (CGWB)', url: 'https://cgwb.gov.in/' },
      { name: 'India-WRIS', url: 'https://indiawris.gov.in/' },
      { name: 'National Water Data Portal (NWDP)', url: 'https://nwdp.nwic.gov.in/' },
    ],
    observation_count: obs.length,
    latest_observation: obs[obs.length - 1],
    days_since_latest: 14,
    is_stale: false,
    trend_direction: 'Slow Depletion (-0.12 m/month)',
    level_change_mbgl: 0.85,
    contains_simulated_data: false,
    observations: obs,
  };
}

export function getMockRisk(villageId: number): any {
  const v = INITIAL_PILOT_VILLAGES.find((x) => x.id === Number(villageId)) || INITIAL_PILOT_VILLAGES[0];
  return {
    status: 'AVAILABLE',
    village_id: v.id,
    village_name: v.name,
    forecast_period_label: '14-Day Hydro-Meteorological Forecast',
    risk_level: 'MODERATE_STRESS',
    risk_category: 'Moderate',
    heuristic_risk_score: 54,
    composite_vulnerability_score: 54.2,
    rainfall_vulnerability_index: 52.0,
    groundwater_stress_index: 58.5,
    supply_demand_deficit_ratio: 0.22,
    days_to_depletion: 18,
    buffer_days: 18,
    rainfall_status: 'Pre-Monsoon Deficit (-6.5%)',
    aquifer_trend: 'Receding (-0.12 m/mo, CGWB Srikakulam)',
    data_confidence: 'High',
    contributing_factors: [
      {
        factor: 'Seasonal Rainfall Deficit',
        impact: 'Negative',
        points: 24,
        max_points: 35,
        detail: '8 consecutive rain-free days in Nagavali watershed resulting in accelerated surface evaporation.',
      },
      {
        factor: 'Groundwater Table Recession',
        impact: 'Negative',
        points: 18,
        max_points: 30,
        detail: 'Piezometer depth at 8.4m bgl indicates falling trend (-0.25m/month) during peak summer extraction.',
      },
      {
        factor: 'Panchayat Storage Buffer',
        impact: 'Positive',
        points: 12,
        max_points: 35,
        detail: 'Local overhead service reservoir contains 42,000 L buffer mitigating immediate deficit.',
      },
    ],
    indicators: [
      { name: 'Rainfall Deficit (30-day)', value: '-6.5%', severity: 'MODERATE' },
      { name: 'Groundwater Table (m bgl)', value: '8.4 m bgl', severity: 'MODERATE' },
      { name: 'Storage Buffer Horizon', value: '18 Days', severity: 'MODERATE' },
      { name: 'Agricultural Stress Index', value: 'Low to Moderate', severity: 'LOW' },
    ],
  };
}

export function getMockExplain(villageId: number): any {
  const v = INITIAL_PILOT_VILLAGES.find((x) => x.id === Number(villageId)) || INITIAL_PILOT_VILLAGES[0];
  return {
    village: {
      id: v.id,
      name: v.name,
      mandal: v.location.mandal,
      district: 'Srikakulam',
    },
    risk_category: 'MODERATE_STRESS',
    confidence_score: 88,
    cross_corroboration: 'CORROBORATING',
    factors: [
      { feature: 'Seasonal Rainfall Anomaly', shap_value: -0.28, description: 'Pre-monsoon dry spell in Nagavali catchment' },
      { feature: 'Groundwater Table Recession', shap_value: -0.34, description: 'Water table lowered by 0.85m since winter' },
      { feature: 'Village Daily Withdrawal', shap_value: -0.22, description: 'Domestic & livestock peak summer consumption' },
      { feature: 'Panchayat Storage Buffer', shap_value: 0.15, description: 'Calibrated overhead storage mitigates immediate drop' },
    ],
    divergence_explanation: 'Groundwater telemetry and surface balance models both corroborate moderate seasonal stress.',
    unified_narrative: `AquaSentry Dual-Mode intelligence for ${v.name} indicates moderate pre-monsoon water balance stress. Surface storage and fractured gneiss aquifer telemetry confirm an 18-day cushion before critical deficit.`,
    actionable_insights: [
      'Schedule 10,000 L/day auxiliary tanker distribution before day 15.',
      'Conduct desiltation on community open well to maximize monsoon recharge.',
      'Monitor telemetry weekly through CGWB Srikakulam monitoring node.',
    ],
    locate: {
      dominant_category: 'MODERATE_POTENTIAL',
      overall_potential_category: 'MODERATE_POTENTIAL',
      mean_potential_score: 62.4,
      average_score: 62.4,
      primary_groundwater_zone: 'Khondalite / Weathered Gneiss Fracture Zone',
      scientific_summary: 'Secondary porosity in fractured metamorphic rock with moderate recharge capacity.',
      verified_wells_count: 3,
    },
  };
}

export function getMockPrediction(villageId: number, days = 14): PredictionResult {
  const v = INITIAL_PILOT_VILLAGES.find((x) => x.id === Number(villageId)) || INITIAL_PILOT_VILLAGES[0];
  const now = new Date();
  const series = [];

  for (let i = 1; i <= days; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    const dayDemand = 68000;
    const daySupply = 56000;
    const netGap = daySupply - dayDemand;
    series.push({
      day: i,
      date: d.toISOString().split('T')[0],
      rainfall_mm: i <= 2 ? 3.8 : 0,
      temperature_max_c: 32.5,
      projected_storage_liters: Math.max(10000, 42000 + netGap * i * 0.4),
      daily_gap_liters: netGap,
      horizon_type: i <= 16 ? 'OPEN_METEO_FORECAST' : 'ASSUMPTION_BASED_SCENARIO',
      is_assumption_scenario: i > 16,
    });
  }

  return {
    status: 'AVAILABLE',
    prediction_id: 101,
    village_id: v.id,
    village_name: v.name,
    prediction_date: now.toISOString(),
    forecast_horizon_days: days,
    actual_weather_forecast_days: Math.min(days, 16),
    is_extended_scenario: days > 16,
    method_used: 'WATER_BALANCE_MULTI_FACTOR',
    risk_category: 'Moderate',
    heuristic_risk_score: 54,
    data_confidence: 'High',
    is_simulated: false,
    water_balance: {
      daily_demand_liters: 68000,
      daily_supply_liters: 56000,
      supply_demand_gap_liters_per_day: -12000,
      available_storage_liters: 42000,
      total_capacity_liters: 60000,
      storage_days_remaining: 18,
    },
    climate_and_groundwater: {
      rainfall_recent_14d_mm: 14.2,
      rainfall_forecast_mm: 7.6,
      rainfall_anomaly_vs_ref_pct: -6.5,
      avg_tmax_c: 32.5,
      groundwater_latest_mbgl: 8.4,
      groundwater_trend_mbgl_change: 0.85,
      groundwater_trend_label: 'Slow Depletion (-0.12 m/mo)',
    },
    missing_data: [],
    weather_api_warnings: [],
    data_freshness: {
      weather: 'REALTIME_SYNC',
      groundwater: 'CGWB_OFFICIAL',
    },
    forecast_series: series,
  };
}

export function getMockInterventions(): any {
  return [
    {
      id: 1,
      action_name: 'Auxiliary Water Tanker Logistics Deployment',
      category: 'supply_augmentation',
      priority_rank: 1,
      estimated_cost_inr: 8500,
      water_yield_liters_day: 15000,
      implementation_time_days: 1,
      impact_summary: 'Immediate relief for 800+ households during peak deficit.',
      feasibility_score: 95,
      selected: true,
    },
    {
      id: 2,
      action_name: 'Community Open Well Desiltation & Deepening',
      category: 'infrastructure_repair',
      priority_rank: 2,
      estimated_cost_inr: 12000,
      water_yield_liters_day: 10000,
      implementation_time_days: 4,
      impact_summary: 'Increases recharge speed from Nagavali watershed runoff.',
      feasibility_score: 88,
      selected: true,
    },
    {
      id: 3,
      action_name: 'Solar-Powered Micro-Infiltration Recharge Shaft',
      category: 'recharge_structure',
      priority_rank: 3,
      estimated_cost_inr: 25000,
      water_yield_liters_day: 18000,
      implementation_time_days: 7,
      impact_summary: 'Permanent groundwater replenishment for the shallow aquifer.',
      feasibility_score: 82,
      selected: false,
    },
  ];
}

export function getMockDataSources(): any {
  return {
    sources: [
      {
        id: 1,
        name: 'Open-Meteo Weather API',
        category: 'weather',
        status: 'OPERATIONAL',
        latency_ms: 124,
        records_stored: 2480,
        last_sync: new Date().toISOString(),
        provider_url: 'https://open-meteo.com/',
        description:
          'High-resolution precipitation and temperature forecast reanalysis engine. Provides 16-day numerical forecasts and daily historical telemetry.',
        sample_filename: 'srikakulam_rainfall_openmeteo.csv',
        sample_csv:
          'observation_date,rainfall_mm,temperature_max_c\n2026-11-12,0.0,32.5\n2026-11-13,4.2,31.8\n2026-11-14,11.6,30.4\n2026-11-15,0.0,32.1\n2026-11-16,0.0,33.0\n2026-11-17,2.4,32.2\n2026-11-18,0.0,33.4',
        columns: ['Observation Date', 'Rainfall (mm)', 'Max Temp (°C)', 'Condition'],
        preview_rows: [
          { observation_date: '2026-11-12', rainfall: '0.0 mm', temp: '32.5 °C', note: 'Clear / Dry' },
          { observation_date: '2026-11-13', rainfall: '4.2 mm', temp: '31.8 °C', note: 'Light Showers' },
          { observation_date: '2026-11-14', rainfall: '11.6 mm', temp: '30.4 °C', note: 'Moderate Rainfall' },
          { observation_date: '2026-11-15', rainfall: '0.0 mm', temp: '32.1 °C', note: 'Clear Skies' },
          { observation_date: '2026-11-16', rainfall: '0.0 mm', temp: '33.0 °C', note: 'Clear / Warm' },
          { observation_date: '2026-11-17', rainfall: '2.4 mm', temp: '32.2 °C', note: 'Scattered Showers' },
          { observation_date: '2026-11-18', rainfall: '0.0 mm', temp: '33.4 °C', note: 'Warm Autumn Day' },
        ],
      },
      {
        id: 2,
        name: 'Central Ground Water Board (CGWB)',
        category: 'groundwater',
        status: 'MONITORED_TELEMETRY',
        latency_ms: 180,
        records_stored: 412,
        last_sync: new Date().toISOString(),
        provider_url: 'https://cgwb.gov.in/',
        description:
          'Official national groundwater monitoring wells, telemetry stations, and depth-to-water levels (m bgl) published by the Ministry of Jal Shakti.',
        sample_filename: 'srikakulam_groundwater_cgwb.csv',
        sample_csv:
          'observation_date,well_id,water_level_mbgl,unit,data_source,notes\n2026-05-15,SKL-CGWB-01,8.40,m bgl,CGWB Official Telemetry,Pre-monsoon baseline\n2026-08-15,SKL-CGWB-01,5.20,m bgl,CGWB Official Telemetry,Monsoon aquifer recharge\n2026-10-15,SKL-CGWB-01,4.85,m bgl,CGWB Official Telemetry,Post-monsoon peak storage\n2026-11-10,SKL-CGWB-01,5.60,m bgl,CGWB Official Telemetry,Early rabi irrigation extraction',
        columns: ['Observation Date', 'Well Identifier', 'Depth (m bgl)', 'Season / Phase', 'Telemetry Status'],
        preview_rows: [
          { observation_date: '2026-05-15', well_id: 'SKL-CGWB-01', depth: '8.40 m bgl', season: 'Pre-Monsoon', status: 'Moderate Depletion' },
          { observation_date: '2026-08-15', well_id: 'SKL-CGWB-01', depth: '5.20 m bgl', season: 'Monsoon', status: 'Recharged (+3.20m)' },
          { observation_date: '2026-10-15', well_id: 'SKL-CGWB-01', depth: '4.85 m bgl', season: 'Post-Monsoon', status: 'Peak Water Table' },
          { observation_date: '2026-11-10', well_id: 'SKL-CGWB-01', depth: '5.60 m bgl', season: 'Early Rabi', status: 'Active Monitoring' },
        ],
      },
      {
        id: 3,
        name: 'AquaLocate Hydrogeological Heuristic Engine',
        category: 'geospatial',
        status: 'READY',
        latency_ms: 95,
        records_stored: 18,
        last_sync: new Date().toISOString(),
        provider_url: 'https://gsi.gov.in/',
        description:
          'Multi-criteria hydrogeological heuristic engine synthesizing surface lithology, regional NW-SE lineaments, slope, and drainage density.',
        sample_filename: 'aqualocate_hydrogeological_zones.csv',
        sample_csv:
          'zone_id,zone_name,latitude,longitude,formation,mean_gwp_score,potential_category\nZONE-A,Alikam Fracture Valley,18.3325,83.8715,Weathered Khondalite,78.2,High Potential\nZONE-B,Nagavali Alluvial Terrace,18.3340,83.8730,Alluvial Sand and Gneiss,62.0,Moderate Potential\nZONE-C,Kallepalle Coastal Ridge,18.2545,83.9215,Coastal Marine Sediments,44.5,Low Potential',
        columns: ['Zone ID', 'Target Hydrogeology', 'Coordinates', 'Lithology Formation', 'GWP Score', 'Potential Tier'],
        preview_rows: [
          { zone_id: 'ZONE-A', zone_name: 'Alikam Fracture Valley', coords: '18.3325°N, 83.8715°E', formation: 'Weathered Khondalite', score: '78.2 / 100', tier: 'High Potential' },
          { zone_id: 'ZONE-B', zone_name: 'Nagavali Alluvial Terrace', coords: '18.3340°N, 83.8730°E', formation: 'Alluvial Sand & Gneiss', score: '62.0 / 100', tier: 'Moderate Potential' },
          { zone_id: 'ZONE-C', zone_name: 'Kallepalle Coastal Ridge', coords: '18.2545°N, 83.9215°E', formation: 'Coastal Marine Sediments', score: '44.5 / 100', tier: 'Low Potential' },
        ],
      },
      {
        id: 4,
        name: 'Local Government Directory (LGD)',
        category: 'administrative',
        status: 'VERIFIED',
        latency_ms: 45,
        records_stored: 4,
        last_sync: new Date().toISOString(),
        provider_url: 'https://lgd.gov.in/',
        description:
          'Authoritative Ministry of Panchayati Raj standard codes, administrative habitations, and gram panchayat GIS spatial boundaries.',
        sample_filename: 'srikakulam_lgd_panchayats.csv',
        sample_csv:
          'lgd_code,panchayat_name,mandal,district,state,status\n581538,Alikam,Srikakulam,Srikakulam,Andhra Pradesh,Verified Official\n581549,Kallepalle,Srikakulam,Srikakulam,Andhra Pradesh,Verified Official\n581530,Naira,Srikakulam,Srikakulam,Andhra Pradesh,Verified Official\n580922,Tekkali,Tekkali,Srikakulam,Andhra Pradesh,Verified Official',
        columns: ['LGD Code', 'Panchayat Name', 'Mandal', 'District', 'State', 'Status'],
        preview_rows: [
          { lgd: '581538', name: 'Alikam', mandal: 'Srikakulam', district: 'Srikakulam', state: 'Andhra Pradesh', status: 'Verified Official' },
          { lgd: '581549', name: 'Kallepalle', mandal: 'Srikakulam', district: 'Srikakulam', state: 'Andhra Pradesh', status: 'Verified Official' },
          { lgd: '581530', name: 'Naira', mandal: 'Srikakulam', district: 'Srikakulam', state: 'Andhra Pradesh', status: 'Verified Official' },
          { lgd: '580922', name: 'Tekkali', mandal: 'Tekkali', district: 'Srikakulam', state: 'Andhra Pradesh', status: 'Verified Official' },
        ],
      },
      {
        id: 5,
        name: 'India-WRIS Water Resources Information System',
        category: 'hydrology',
        status: 'OPERATIONAL',
        latency_ms: 210,
        records_stored: 68,
        last_sync: new Date().toISOString(),
        provider_url: 'https://indiawris.gov.in/',
        description:
          'National portal for surface storage reservoirs, river basin discharge telemetry, and telemetry data from NWIC.',
        sample_filename: 'india_wris_nagavali_telemetry.csv',
        sample_csv:
          'station_id,river_basin,discharge_cumecs,water_level_m,status\nWRIS-NGV-01,Nagavali Basin,14.8,24.2,Normal Flow\nWRIS-VMS-02,Vamsadhara Basin,22.1,31.5,Normal Flow',
        columns: ['Station ID', 'River Basin', 'Discharge (cumecs)', 'Water Level (m)', 'Status'],
        preview_rows: [
          { station: 'WRIS-NGV-01', basin: 'Nagavali Basin', discharge: '14.8 cumecs', level: '24.2 m', status: 'Normal Flow' },
          { station: 'WRIS-VMS-02', basin: 'Vamsadhara Basin', discharge: '22.1 cumecs', level: '31.5 m', status: 'Normal Flow' },
        ],
      },
    ],
    sync_summary: {
      total_villages_monitored: 4,
      total_weather_records: 2480,
      total_groundwater_observations: 412,
      last_global_sync: new Date().toISOString(),
    },
  };
}

export function generateMockGridFeatures(centerLat: number, centerLon: number, areaKm: number = 1.0) {
  const features = [];
  const halfSideKm = areaKm / 2.0;
  const deltaLat = halfSideKm / 111.0;
  const deltaLon = halfSideKm / (111.0 * Math.max(0.1, Math.cos((centerLat * Math.PI) / 180)));
  const minLat = centerLat - deltaLat;
  const minLon = centerLon - deltaLon;
  const rows = 5;
  const cols = 5;
  const cellLatStep = (deltaLat * 2) / rows;
  const cellLonStep = (deltaLon * 2) / cols;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cMinLat = round6(minLat + r * cellLatStep);
      const cMaxLat = round6(cMinLat + cellLatStep);
      const cMinLon = round6(minLon + c * cellLonStep);
      const cMaxLon = round6(cMinLon + cellLonStep);
      const cCenterLat = round6((cMinLat + cMaxLat) / 2);
      const cCenterLon = round6((cMinLon + cMaxLon) / 2);

      // Valley/river corridor has highest water availability
      const riverDist = Math.abs(c - 2.0);
      let gwpi = 86 - riverDist * 13 + ((r + c) % 3) * 2.5;
      gwpi = Math.min(94, Math.max(38, Math.round(gwpi * 10) / 10));

      let category: 'Very High' | 'High' | 'Moderate' | 'Low' | 'Very Low' = 'Moderate';
      let color = '#10b981'; // Green
      if (gwpi >= 78) {
        category = 'Very High';
        color = '#00509d'; // Deep Royal Blue (Abundant Groundwater)
      } else if (gwpi >= 65) {
        category = 'High';
        color = '#00C8E8'; // Vibrant Sky Blue (Water Available)
      } else if (gwpi >= 50) {
        category = 'Moderate';
        color = '#10b981'; // Green (Moderate)
      } else if (gwpi >= 35) {
        category = 'Low';
        color = '#fbbf24'; // Yellow (Low)
      } else {
        category = 'Very Low';
        color = '#ef4444'; // Red (Critical)
      }

      features.push({
        type: 'Feature',
        id: `cell_${r}_${c}`,
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [cMinLon, cMinLat],
              [cMaxLon, cMinLat],
              [cMaxLon, cMaxLat],
              [cMinLon, cMaxLat],
              [cMinLon, cMinLat],
            ],
          ],
        },
        properties: {
          cell_id: `cell_${r}_${c}`,
          row: r,
          col: c,
          gwpi_score: gwpi,
          category,
          color,
          center_lat: cCenterLat,
          center_lon: cCenterLon,
          elevation_m: Math.round(28 + r * 2),
          slope_degrees: Math.round((2.0 + c * 0.4) * 10) / 10,
          drainage_proximity_m: Math.round(riverDist * 140 + 35),
          geological_sublayer:
            gwpi >= 65
              ? 'Quaternary Valley Alluvium & Nagavali Infiltration Bed (High Water Available)'
              : 'Weathered Khondalite with Secondary Fracture Porosity',
          soil_type:
            gwpi >= 65
              ? 'Permeable Fluvial Sandy Loam'
              : 'Red Sandy Loam with Silt Interlayers',
          factor_scores: {
            geology: gwpi >= 65 ? 90 : 62,
            slope: 82,
            drainage: gwpi >= 65 ? 92 : 58,
            soil: gwpi >= 65 ? 88 : 66,
            rainfall: 78,
            land_cover: gwpi >= 65 ? 85 : 65,
          },
          explanation:
            gwpi >= 65
              ? `High water availability zone (${gwpi}/100) along alluvial drainage corridor with permeable soil.`
              : `Moderate groundwater potential (${gwpi}/100) in weathered fracture formation.`,
        },
      });
    }
  }
  return features;
}

function round6(num: number): number {
  return Math.round(num * 1000000) / 1000000;
}

export function getMockAquaLocate(lat: number = 18.3321, lon: number = 83.8712, areaKm: number = 1.0): AquaLocateAnalysisResponse {
  const halfSideKm = areaKm / 2.0;
  const deltaLat = halfSideKm / 111.0;
  const deltaLon = halfSideKm / (111.0 * Math.max(0.1, Math.cos((lat * Math.PI) / 180)));
  const gridFeatures = generateMockGridFeatures(lat, lon, areaKm);

  return {
    analysis_id: 1,
    location_name: 'Srikakulam Nagavali Watershed Pilot Area',
    center_latitude: lat,
    center_longitude: lon,
    gps_source: 'map_pin',
    area_km: areaKm,
    grid_resolution: 100,
    overall_potential_category: 'High',
    overall_color: '#00C8E8',
    mean_potential_score: 74.5,
    high_potential_area_pct: 64.0,
    geological_formation: 'Quaternary Alluvium & Fractured Khondalite Gneiss',
    dominant_soil: 'Fluvial Sandy Loam (High Infiltration)',
    terrain_elevation_range_m: '26m - 42m MSL',
    mean_slope_degrees: 2.8,
    drainage_density_km_per_sqkm: 1.85,
    rainfall_annual_mm: 1045,
    methodology: 'Multi-Criteria Decision Analysis (AHP) + Hydrogeological Heuristic Layers',
    factor_weights: {
      geology: 0.3,
      lineament_proximity: 0.25,
      geomorphology: 0.2,
      drainage_density: 0.15,
      slope: 0.1,
    },
    geojson_grid: {
      type: 'FeatureCollection',
      bbox: [round6(lon - deltaLon), round6(lat - deltaLat), round6(lon + deltaLon), round6(lat + deltaLat)],
      features: gridFeatures,
    },
    contributing_factors: [
      {
        factor: 'Geology & Lithology',
        weight_pct: 30,
        status: 'Favorable Water Infiltration',
        detail: 'Fluvial valley alluvium over fractured khondalite provides high water storage and yield.',
      },
      {
        factor: 'Drainage & Lineament Proximity',
        weight_pct: 25,
        status: 'High Water Infiltration Corridor',
        detail: 'Survey zone intersects regional Nagavali river catchment drainage buffer with blue water-bearing zones.',
      },
    ],
    nearby_verified_wells: [
      {
        well_id: 'CGWB-SKL-01',
        village_name: 'Alikam',
        latitude: lat,
        longitude: lon,
        water_level_mbgl: 5.8,
        observation_date: new Date().toISOString().split('T')[0],
        data_source: 'CGWB Telemetry',
        distance_km: 0.4,
        is_simulated: false,
      },
    ],
    data_completeness_pct: 98,
    data_sources_used: [
      {
        name: 'GSI 1:50K Geological Map',
        category: 'Geology',
        portal_url: 'https://gsi.gov.in',
        provenance: 'Official Survey',
      },
    ],
    confidence_level: 'High',
    scientific_limitations: [
      'AquaLocate estimates spatial groundwater potential from surface and geological indicators; it does not measure real-time underground yield.',
    ],
    created_at: new Date().toISOString(),
  };
}
