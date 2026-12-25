"""Idempotently register ALL 26 Andhra Pradesh districts in legacy locations + villages tables
using verified centroids from p2_ap_districts (no fake observations added!)."""

import sqlite3
from datetime import datetime, timezone
from pathlib import Path

DB = Path(r"C:\Users\DIVYA19\.gemini\antigravity\scratch\AquaSentry-AI\backend\aquasentry.db")
conn = sqlite3.connect(DB)
cur = conn.cursor()
now_iso = datetime.now(timezone.utc).isoformat()

# Existing non-demo districts already in villages
existing_districts = {
    r[0]
    for r in cur.execute("""
        SELECT DISTINCT l.district FROM villages v
        JOIN locations l ON v.location_id = l.id
        WHERE v.is_demo_scenario = 0
    """)
}

dists = cur.execute("""
    SELECT district_name, centroid_lat, centroid_lon, district_id
    FROM p2_ap_districts
    ORDER BY district_name
""").fetchall()

added = 0
for dname, lat, lon, did in dists:
    if dname in existing_districts:
        continue
    if lat is None or lon is None:
        continue
    cur.execute("""
        INSERT INTO locations (state, district, mandal, latitude, longitude, coordinate_source, coordinate_verified, lgd_code, created_at)
        VALUES ('Andhra Pradesh', ?, ?, ?, ?, '00_AP_Boundaries/ap_26_districts.geojson centroid', 1, NULL, ?)
    """, (dname, f"{dname} HQ", lat, lon, now_iso))
    loc_id = cur.lastrowid
    cur.execute("""
        INSERT INTO villages (name, location_id, primary_water_source, notes, is_demo_scenario, created_at)
        VALUES (?, ?, 'District Reference (APWRIMS / CGWB / Open-Meteo)', ?, 0, ?)
    """, (f"{dname} (District)", loc_id, f"Official AP 26-district reference entry for {dname}. Uses real Phase 2 district datasets.", now_iso))
    added += 1

conn.commit()
total_non_demo_dists = cur.execute("""
    SELECT COUNT(DISTINCT l.district) FROM villages v
    JOIN locations l ON v.location_id = l.id
    WHERE v.is_demo_scenario = 0
""").fetchone()[0]
total_villages = cur.execute("SELECT COUNT(*) FROM villages").fetchone()[0]
print(f"ADDED {added} districts | Total unique districts in global dropdown: {total_non_demo_dists}/26 | Total rows in villages: {total_villages}")
conn.close()
