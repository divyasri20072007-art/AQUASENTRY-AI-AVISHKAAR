import sqlite3
from datetime import datetime, timezone
from pathlib import Path

DB = Path(r"C:\Users\DIVYA19\.gemini\antigravity\scratch\AquaSentry-AI\backend\aquasentry.db")
conn = sqlite3.connect(DB)
cur = conn.cursor()
now_iso = datetime.now(timezone.utc).isoformat()
exists = cur.execute("SELECT id FROM villages WHERE name='Srikakulam (District)'").fetchone()
if not exists:
    lat, lon = cur.execute("SELECT centroid_lat, centroid_lon FROM p2_ap_districts WHERE district_name='Srikakulam'").fetchone()
    cur.execute("""
        INSERT INTO locations (state, district, mandal, latitude, longitude, coordinate_source, coordinate_verified, lgd_code, created_at)
        VALUES ('Andhra Pradesh', 'Srikakulam', 'Srikakulam HQ', ?, ?, '00_AP_Boundaries/ap_26_districts.geojson centroid', 1, NULL, ?)
    """, (lat, lon, now_iso))
    loc_id = cur.lastrowid
    cur.execute("""
        INSERT INTO villages (name, location_id, primary_water_source, notes, is_demo_scenario, created_at)
        VALUES ('Srikakulam (District)', ?, 'District Reference (APWRIMS / CGWB / Open-Meteo)', 'Official AP 26-district reference entry for Srikakulam.', 0, ?)
    """, (loc_id, now_iso))
    conn.commit()
cnt = cur.execute("SELECT COUNT(*) FROM villages WHERE name LIKE '%(District)%'").fetchone()[0]
print(f"District reference rows in global selector: {cnt} / 26")
conn.close()
