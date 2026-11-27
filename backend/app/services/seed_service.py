"""Seed verified Srikakulam district locations and explicit demonstration scenarios.

Important:
- Real Srikakulam locations use verified public geographic coordinates and LGD context.
- Real villages start WITHOUT invented groundwater measurements or fake demand/supply numbers!
- Demonstration scenarios are ONLY loaded on explicit user request and are prominently flagged
  with: "SIMULATED DEMONSTRATION DATA – NOT A REAL OBSERVATION".
"""

from datetime import date, timedelta
from typing import Any, Dict

from sqlalchemy.orm import Session

from app.models.entities import (
    DataSource,
    GroundwaterObservation,
    Location,
    RainfallObservation,
    StorageInfo,
    Village,
    WaterDemand,
    WaterResource,
    WaterSupply,
)

SIMULATED_WARNING = "SIMULATED DEMONSTRATION DATA – NOT A REAL OBSERVATION"

VERIFIED_SRIKAKULAM_PILOT_VILLAGES = [
    {
        "name": "Alikam",
        "mandal": "Srikakulam",
        "latitude": 18.3321,
        "longitude": 83.8712,
        "lgd_code": "581538",
        "coordinate_source": "Local Government Directory (LGD) / Srikakulam Mandal Spatial Reference",
        "primary_water_source": "Overhead Water Tank & Open Wells",
        "notes": "Rural gram panchayat in Srikakulam Mandal, Srikakulam District, Andhra Pradesh.",
        "resources": [
            {"name": "Alikam Panchayat OHT-1", "resource_type": "water_tank", "capacity_liters": 60000.0, "height_meters": 4.0, "diameter_meters": 4.37, "is_calibrated": True},
            {"name": "Alikam Community Open Well", "resource_type": "open_well", "well_identifier": "ALK-OW-01", "is_calibrated": False},
        ],
    },
    {
        "name": "Kallepalle",
        "mandal": "Srikakulam",
        "latitude": 18.2541,
        "longitude": 83.9210,
        "lgd_code": "581549",
        "coordinate_source": "Local Government Directory (LGD) / Srikakulam Mandal Spatial Reference",
        "primary_water_source": "Coastal Open Wells & Village Pond",
        "notes": "Coastal rural habitation near Bay of Bengal in Srikakulam Mandal.",
        "resources": [
            {"name": "Kallepalle Main Storage Tank", "resource_type": "water_tank", "capacity_liters": 45000.0, "height_meters": 3.5, "diameter_meters": 4.04, "is_calibrated": True},
            {"name": "Kallepalle East Open Well", "resource_type": "open_well", "well_identifier": "KLP-OW-02", "is_calibrated": False},
        ],
    },
    {
        "name": "Naira",
        "mandal": "Srikakulam",
        "latitude": 18.3510,
        "longitude": 83.8520,
        "lgd_code": "581530",
        "coordinate_source": "Local Government Directory (LGD) / Srikakulam Mandal Spatial Reference",
        "primary_water_source": "Open Wells & Nagavali Basin Borewells",
        "notes": "Agricultural rural village in Srikakulam Mandal.",
        "resources": [
            {"name": "Naira Grama Tank", "resource_type": "water_tank", "capacity_liters": 50000.0, "is_calibrated": False},
            {"name": "Naira Irrigation Pond", "resource_type": "village_pond", "is_calibrated": False},
        ],
    },
    {
        "name": "Tekkali (Mandal HQ)",
        "mandal": "Tekkali",
        "latitude": 18.6057,
        "longitude": 84.2355,
        "lgd_code": None,
        "coordinate_source": "Public Geographic Gazetteer / Tekkali Revenue Division Reference",
        "primary_water_source": "Overhead Tanks, Open Wells & Minor Irrigation Tanks",
        "notes": "Revenue division & mandal headquarters in central Srikakulam district.",
        "resources": [
            {"name": "Tekkali Ward-3 OHT", "resource_type": "water_tank", "capacity_liters": 100000.0, "height_meters": 5.0, "diameter_meters": 5.05, "is_calibrated": True},
        ],
    },
    {
        "name": "Palasa-Kasibugga",
        "mandal": "Palasa",
        "latitude": 18.7731,
        "longitude": 84.4078,
        "lgd_code": None,
        "coordinate_source": "Public Geographic Gazetteer / Palasa Mandal Reference",
        "primary_water_source": "Storage Reservoirs & Open Wells",
        "notes": "Northern Srikakulam cashew-belt hub where pre-monsoon water stress frequently occurs.",
        "resources": [
            {"name": "Palasa Rural Feeder Tank", "resource_type": "water_tank", "capacity_liters": 80000.0, "is_calibrated": False},
            {"name": "Palasa Check-Dam Reservoir", "resource_type": "small_reservoir", "is_calibrated": False},
        ],
    },
    {
        "name": "Narasannapeta",
        "mandal": "Narasannapeta",
        "latitude": 18.4143,
        "longitude": 84.0446,
        "lgd_code": None,
        "coordinate_source": "Public Geographic Gazetteer / Narasannapeta Mandal Reference",
        "primary_water_source": "Vamsadhara Canal Fed Tanks & Open Wells",
        "notes": "Mandal center in eastern Srikakulam district.",
        "resources": [
            {"name": "Narasannapeta Panchayat Well", "resource_type": "open_well", "well_identifier": "NRP-OW-01", "is_calibrated": False},
        ],
    },
]

DEFAULT_DATA_SOURCES = [
    {
        "name": "Open-Meteo Forecast API",
        "category": "weather",
        "provider_url": "https://open-meteo.com/en/docs",
        "description": "Real-time daily weather forecast (precipitation, temperature, ET0) up to 16 days.",
        "is_official": True,
    },
    {
        "name": "Open-Meteo Historical Archive (ERA5 / IFS)",
        "category": "weather",
        "provider_url": "https://open-meteo.com/en/docs/historical-weather-api",
        "description": "Historical gridded daily rainfall, temperature, and reference evapotranspiration.",
        "is_official": True,
    },
    {
        "name": "NASA POWER (AG Community PRECTOTCORR)",
        "category": "weather",
        "provider_url": "https://power.larc.nasa.gov/",
        "description": "Satellite-derived daily precipitation, temperature, and relative humidity.",
        "is_official": True,
    },
    {
        "name": "Central Ground Water Board (CGWB)",
        "category": "groundwater",
        "provider_url": "https://cgwb.gov.in/",
        "description": "Official national groundwater monitoring well observations in m bgl (via CSV import or verified entry).",
        "is_official": True,
    },
    {
        "name": "India-WRIS",
        "category": "groundwater",
        "provider_url": "https://indiawris.gov.in/",
        "description": "India Water Resources Information System groundwater station records.",
        "is_official": True,
    },
    {
        "name": "National Water Data Portal (NWDP)",
        "category": "groundwater",
        "provider_url": "https://nwdp.nwic.gov.in/",
        "description": "Bulk downloadable CGWB manual and telemetry groundwater datasets.",
        "is_official": True,
    },
]


def seed_initial_pilot_data(db: Session) -> None:
    """Seed verified pilot locations and official data source metadata (idempotent)."""
    for src in DEFAULT_DATA_SOURCES:
        exists = db.query(DataSource).filter(DataSource.name == src["name"]).first()
        if not exists:
            db.add(DataSource(**src))

    if db.query(Village).count() == 0:
        for v_data in VERIFIED_SRIKAKULAM_PILOT_VILLAGES:
            loc = Location(
                state="Andhra Pradesh",
                district="Srikakulam",
                mandal=v_data["mandal"],
                latitude=v_data["latitude"],
                longitude=v_data["longitude"],
                coordinate_source=v_data["coordinate_source"],
                coordinate_verified=True,
                lgd_code=v_data["lgd_code"],
            )
            db.add(loc)
            db.flush()

            village = Village(
                name=v_data["name"],
                location_id=loc.id,
                primary_water_source=v_data["primary_water_source"],
                notes=v_data["notes"],
                is_demo_scenario=False,
            )
            db.add(village)
            db.flush()

            for res in v_data["resources"]:
                db.add(
                    WaterResource(
                        village_id=village.id,
                        name=res["name"],
                        resource_type=res["resource_type"],
                        well_identifier=res.get("well_identifier"),
                        capacity_liters=res.get("capacity_liters"),
                        height_meters=res.get("height_meters"),
                        diameter_meters=res.get("diameter_meters"),
                        is_calibrated=res.get("is_calibrated", False),
                        provenance="pilot_configuration",
                    )
                )

    db.commit()


def load_demo_scenario(db: Session, scenario: str) -> Dict[str, Any]:
    """Create or refresh an explicitly labelled simulated demonstration village dataset."""
    today = date.today()
    if scenario == "normal_sufficient":
        village_name = "Demo Scenario A — Normal Rainfall & Sufficient Supply (Srikakulam Ref)"
        mandal = "Srikakulam"
        lat, lon = 18.2970, 83.8968
        daily_demand = 65000.0
        daily_supply = 74000.0
        capacity = 120000.0
        available_storage = 96000.0
        gw_levels = [4.1, 4.0, 3.9, 3.85]  # shallow/recovering m bgl
        rain_series = [12.4, 8.2, 0.0, 18.5, 6.0, 2.5, 14.0, 9.4, 0.0, 11.2, 7.8, 5.0, 13.6, 8.1]
        forecast_series = [6.5, 11.0, 4.2, 0.0, 8.5, 12.0, 5.0]
        description = (
            "Normal monsoon/post-monsoon rainfall, recovering groundwater levels (~3.85 m bgl), "
            "healthy storage buffer (80%), and daily supply exceeding demand."
        )
    elif scenario == "reduced_rainfall_high_demand":
        village_name = "Demo Scenario B — Reduced Rainfall & Increased Demand (Palasa Ref)"
        mandal = "Palasa"
        lat, lon = 18.7731, 84.4078
        daily_demand = 92000.0
        daily_supply = 56000.0
        capacity = 100000.0
        available_storage = 22000.0
        gw_levels = [6.2, 7.1, 8.4, 9.8]  # steadily declining m bgl
        rain_series = [0.0, 0.0, 1.2, 0.0, 0.0, 0.0, 0.4, 0.0, 0.0, 0.0, 0.0, 0.5, 0.0, 0.0]
        forecast_series = [0.0, 0.0, 0.0, 0.5, 0.0, 0.0, 0.0]
        description = (
            "Prolonged dry spell, declining groundwater trend (6.2 -> 9.8 m bgl), low tank storage (22%), "
            "and high daily demand exceeding supply by 36,000 L/day."
        )
    else:
        raise ValueError("Unsupported demo scenario")

    village = db.query(Village).filter(Village.name == village_name).first()
    if not village:
        loc = Location(
            state="Andhra Pradesh",
            district="Srikakulam",
            mandal=mandal,
            latitude=lat,
            longitude=lon,
            coordinate_source="Srikakulam District Reference Coordinate (Used for Labeled Simulation Demo)",
            coordinate_verified=True,
        )
        db.add(loc)
        db.flush()
        village = Village(
            name=village_name,
            location_id=loc.id,
            population=1450 if scenario == "normal_sufficient" else 1900,
            households=340 if scenario == "normal_sufficient" else 440,
            primary_water_source="Overhead Tank + Open Wells (Simulated Scenario)",
            notes=f"{SIMULATED_WARNING}. {description}",
            is_demo_scenario=True,
        )
        db.add(village)
        db.flush()
        db.add(
            WaterResource(
                village_id=village.id,
                name="Demo Overhead Tank",
                resource_type="water_tank",
                capacity_liters=capacity,
                height_meters=4.5,
                diameter_meters=5.2,
                is_calibrated=True,
                provenance="simulated_demo",
            )
        )
    else:
        # Clear previous simulated entries for clean reload
        db.query(GroundwaterObservation).filter(GroundwaterObservation.village_id == village.id).delete()
        db.query(RainfallObservation).filter(RainfallObservation.village_id == village.id).delete()
        db.query(WaterDemand).filter(WaterDemand.village_id == village.id).delete()
        db.query(WaterSupply).filter(WaterSupply.village_id == village.id).delete()
        db.query(StorageInfo).filter(StorageInfo.village_id == village.id).delete()

    sim_source = f"{SIMULATED_WARNING} ({scenario})"

    # Add dated groundwater observations (90d, 60d, 30d, 5d ago)
    offsets = [90, 60, 30, 5]
    for offset, level in zip(offsets, gw_levels):
        db.add(
            GroundwaterObservation(
                village_id=village.id,
                well_id="DEMO-WELL-01",
                water_level_mbgl=level,
                unit="m bgl",
                observation_date=today - timedelta(days=offset),
                data_source=sim_source,
                provenance_type="simulated_demo",
                is_simulated=True,
                notes=SIMULATED_WARNING,
            )
        )

    # Add 14 historical + 7 forecast simulated rainfall records
    for idx, rain in enumerate(rain_series):
        obs_dt = today - timedelta(days=len(rain_series) - idx)
        db.add(
            RainfallObservation(
                village_id=village.id,
                observation_date=obs_dt,
                rainfall_mm=rain,
                temperature_max_c=31.0 if scenario == "normal_sufficient" else 38.5,
                temperature_min_c=24.0 if scenario == "normal_sufficient" else 27.5,
                evapotranspiration_mm=3.6 if scenario == "normal_sufficient" else 6.4,
                unit="mm",
                record_type="simulated_demo",
                data_source=sim_source,
                provenance_type="simulated_demo",
                is_simulated=True,
            )
        )

    for idx, rain in enumerate(forecast_series):
        obs_dt = today + timedelta(days=idx + 1)
        db.add(
            RainfallObservation(
                village_id=village.id,
                observation_date=obs_dt,
                rainfall_mm=rain,
                temperature_max_c=30.5 if scenario == "normal_sufficient" else 39.0,
                temperature_min_c=23.5 if scenario == "normal_sufficient" else 28.0,
                evapotranspiration_mm=3.5 if scenario == "normal_sufficient" else 6.6,
                unit="mm",
                record_type="simulated_demo",
                data_source=sim_source,
                provenance_type="simulated_demo",
                is_simulated=True,
            )
        )

    db.add(
        WaterDemand(
            village_id=village.id,
            observation_date=today,
            daily_demand_liters=daily_demand,
            data_source=sim_source,
            provenance_type="simulated_demo",
            is_simulated=True,
        )
    )
    db.add(
        WaterSupply(
            village_id=village.id,
            observation_date=today,
            daily_supply_liters=daily_supply,
            data_source=sim_source,
            provenance_type="simulated_demo",
            is_simulated=True,
        )
    )
    db.add(
        StorageInfo(
            village_id=village.id,
            observation_date=today,
            total_capacity_liters=capacity,
            available_storage_liters=available_storage,
            data_source=sim_source,
            provenance_type="simulated_demo",
            is_simulated=True,
        )
    )

    db.commit()
    db.refresh(village)
    return {
        "village_id": village.id,
        "village_name": village.name,
        "scenario": scenario,
        "warning": SIMULATED_WARNING,
        "description": description,
    }
