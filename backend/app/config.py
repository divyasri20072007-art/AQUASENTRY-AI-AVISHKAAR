"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Typed application settings with safe defaults and env override."""

    app_name: str = "AquaSentry AI"
    app_env: str = "development"
    log_level: str = "INFO"

    database_url: str = f"sqlite:///{(BASE_DIR / 'aquasentry.db').as_posix()}"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    max_image_size_mb: int = 10
    max_csv_size_mb: int = 5
    upload_dir: str = str(BASE_DIR / "uploads")

    open_meteo_forecast_url: str = "https://api.open-meteo.com/v1/forecast"
    open_meteo_archive_url: str = "https://archive-api.open-meteo.com/v1/archive"
    nasa_power_api_url: str = "https://power.larc.nasa.gov/api/temporal/daily/point"
    external_api_timeout_seconds: int = 15

    # Optional provider credentials (never exposed to frontend)
    open_meteo_api_key: str = ""
    india_wris_api_key: str = ""
    cgwb_api_key: str = ""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def max_image_bytes(self) -> int:
        return self.max_image_size_mb * 1024 * 1024

    @property
    def max_csv_bytes(self) -> int:
        return self.max_csv_size_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    return Settings()
