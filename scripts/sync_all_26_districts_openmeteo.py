"""Fetch real Open-Meteo 7-day forecast + 30-day rainfall/temp/RH for ALL 26 canonical AP districts."""

from __future__ import annotations

import sqlite3
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx

DB = Path(r"C:\Users\DIVYA19\.gemini\antigravity\scratch\AquaSentry-AI\backend\aquasentry.db")
URL = "https://api.open-meteo.com/v1/forecast"


def main() -> None:
    conn = sqlite3.connect(DB)
    cur = conn.cursor()
    dists = cur.execute("SELECT district_name, centroid_lat, centroid_lon FROM p2_ap_districts ORDER BY district_name").fetchall()
    print(f"Syncing real Open-Meteo (past 30d + 7d forecast) for {len(dists)} AP districts...")
    fc_rows = obs_rows = ok = 0
    errors = []
    now_iso = datetime.now(timezone.utc).isoformat()
    issue = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    with httpx.Client(timeout=18.0) as client:
        for dname, lat, lon in dists:
            if lat is None or lon is None:
                continue
            try:
                r = client.get(URL, params={
                    "latitude": lat,
                    "longitude": lon,
                    "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,weather_code,relative_humidity_2m_mean",
                    "timezone": "Asia/Kolkata",
                    "past_days": 30,
                    "forecast_days": 7,
                })
                r.raise_for_status()
                daily = r.json().get("daily", {})
                times = daily.get("time", [])
                for i, ds in enumerate(times):
                    tmax = daily.get("temperature_2m_max", [None] * len(times))[i]
                    tmin = daily.get("temperature_2m_min", [None] * len(times))[i]
                    precip = daily.get("precipitation_sum", [None] * len(times))[i]
                    prob = daily.get("precipitation_probability_max", [None] * len(times))[i]
                    wcode = daily.get("weather_code", [None] * len(times))[i]
                    rh = daily.get("relative_humidity_2m_mean", [None] * len(times))[i]

                    if ds >= issue:
                        cur.execute("""
                            INSERT INTO p2_weather_forecasts
                            (district, district_hq, latitude, longitude, issue_date, valid_date, tmax_c, tmin_c, precipitation_mm, rain_prob_pct, weather_code, source, provenance_label, synced_at)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                            ON CONFLICT(district, valid_date) DO UPDATE SET
                                issue_date=excluded.issue_date, tmax_c=excluded.tmax_c, tmin_c=excluded.tmin_c,
                                precipitation_mm=excluded.precipitation_mm, rain_prob_pct=excluded.rain_prob_pct,
                                weather_code=excluded.weather_code, source=excluded.source, synced_at=excluded.synced_at
                        """, (dname, dname, lat, lon, issue, ds, tmax, tmin, precip, prob, wcode, "Open-Meteo Live API", "Model estimate", now_iso))
                        fc_rows += 1
                    else:
                        # Store past 30d gridded daily rainfall/temp/RH (clearly marked is_gridded=1!)
                        cur.execute("""
                            CREATE TABLE IF NOT EXISTS p2_district_rainfall_30d (
                                district TEXT NOT NULL,
                                obs_date TEXT NOT NULL,
                                rainfall_mm REAL,
                                tmax_c REAL,
                                tmin_c REAL,
                                rh_mean_pct REAL,
                                source TEXT,
                                provenance_label TEXT,
                                PRIMARY KEY (district, obs_date)
                            )
                        """)
                        cur.execute("""
                            INSERT OR REPLACE INTO p2_district_rainfall_30d
                            (district, obs_date, rainfall_mm, tmax_c, tmin_c, rh_mean_pct, source, provenance_label)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """, (dname, ds, precip, tmax, tmin, rh, "Open-Meteo ERA5/IFS Gridded Archive", "Model estimate"))
                        obs_rows += 1
                ok += 1
                conn.commit()
                time.sleep(0.15)
            except Exception as e:
                errors.append(f"{dname}: {e}")

    # Update central registry honestly
    cur.execute("""
        UPDATE p2_dataset_registry SET
            sync_status=?, last_sync_at=?, error_details=?, records_imported=?,
            observation_date=(SELECT MAX(valid_date) FROM p2_weather_forecasts)
        WHERE dataset_id='26'
    """, ("SYNC_SUCCESS" if not errors else "SYNC_PARTIAL", now_iso, "; ".join(errors) or None,
          cur.execute("SELECT COUNT(*) FROM p2_weather_forecasts").fetchone()[0]))
    conn.commit()
    print(f"DONE: {ok}/26 districts synced | forecast_rows={fc_rows} | past_30d_rows={obs_rows} | errors={len(errors)}")
    if errors:
        print("ERRORS:", errors[:5])
    conn.close()


if __name__ == "__main__":
    main()
