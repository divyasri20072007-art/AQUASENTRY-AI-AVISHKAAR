import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { AlertTriangle, CheckCircle2, Database, Droplets, Search, Sprout, Waves } from 'lucide-react';
import { v2Api } from '../services/v2Api';
import { DataLabelBadge } from './DataLabelBadge';
import { DistrictFilterBar } from './DistrictFilterBar';

const CARD = 'rounded-2xl p-4 sm:p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50';

const depthColor = (d: number | null) => {
  if (d == null) return '#64748b';
  if (d >= 15) return '#ef4444';
  if (d >= 8) return '#f59e0b';
  return '#10b981';
};

const WellBoundsController: React.FC<{ wells: any[] }> = ({ wells }) => {
  const map = useMap();
  useEffect(() => {
    const pts = wells.filter((w) => Number.isFinite(w.latitude) && Number.isFinite(w.longitude));
    if (pts.length === 0) return;
    if (pts.length === 1) {
      map.setView([pts[0].latitude, pts[0].longitude], 10);
      return;
    }
    const lats = pts.map((w) => w.latitude);
    const lons = pts.map((w) => w.longitude);
    map.fitBounds(
      [
        [Math.min(...lats), Math.min(...lons)],
        [Math.max(...lats), Math.max(...lons)],
      ],
      { padding: [28, 28], maxZoom: 11 }
    );
  }, [wells, map]);
  return null;
};

export const AquaWaterLivePanel: React.FC<{ initialDistrict?: string }> = ({ initialDistrict = '' }) => {
  const [district, setDistrict] = useState(initialDistrict);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = (d = district) => {
    setLoading(true);
    setError(null);
    v2Api
      .getAquaWaterOverview(d || undefined)
      .then(setData)
      .catch((e: any) => setError(e?.message || 'Unable to load AquaWater database view.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (initialDistrict) setDistrict(initialDistrict);
  }, [initialDistrict]);

  useEffect(() => {
    load(district);
  }, [district]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Waves className="h-5 w-5 text-cyan-500" />
          <h3 className="font-extrabold text-sm sm:text-base">Real Andhra Pradesh Surface Water Data</h3>
        </div>
        <DistrictFilterBar value={district} onChange={setDistrict} onRefresh={() => load()} loading={loading} />
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {loading && !data && <div className="h-32 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />}

      {data && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className={CARD}>
              <div className="flex justify-between items-center mb-1"><span className="text-slate-500">Reservoirs</span><DataLabelBadge label={data.provenance.reservoirs.label} /></div>
              <p className="text-xl font-extrabold">{data.kpis.reservoir_count}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">{data.kpis.reservoir_current_tmc} / {data.kpis.reservoir_gross_tmc} TMC ({data.kpis.reservoir_fill_pct ?? '—'}%)</p>
            </div>
            <div className={CARD}>
              <div className="flex justify-between items-center mb-1"><span className="text-slate-500">Conservation Structures</span><DataLabelBadge label={data.provenance.conservation.label} /></div>
              <p className="text-xl font-extrabold">{Number(data.kpis.conservation_structures_total).toLocaleString()}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">APWRIMS WFS structures across categories</p>
            </div>
            <div className={CARD}>
              <div className="flex justify-between items-center mb-1"><span className="text-slate-500">Surface Stress</span><DataLabelBadge label="Official estimate" /></div>
              <p className="text-sm font-extrabold leading-snug">{data.kpis.surface_stress_indicator}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">{data.kpis.irrigation_projects_count} projects · {data.kpis.disaster_events_count} disaster logs</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={`${CARD} overflow-x-auto`}>
              <h4 className="font-bold text-sm mb-2">Top Reservoirs (APWRIMS)</h4>
              <table className="w-full text-[11px] text-left">
                <thead><tr className="border-b border-slate-300 dark:border-slate-700 text-slate-500"><th className="py-1.5 pr-2">Reservoir</th><th className="py-1.5 pr-2">District</th><th className="py-1.5 pr-2">Cur/Gross TMC</th><th className="py-1.5">Fill %</th></tr></thead>
                <tbody>
                  {data.reservoirs.slice(0, 12).map((r: any) => (
                    <tr key={r.id} className="border-b border-slate-200/50 dark:border-slate-800 last:border-0">
                      <td className="py-1.5 pr-2 font-semibold">{r.name}</td>
                      <td className="py-1.5 pr-2">{r.district || '—'}</td>
                      <td className="py-1.5 pr-2">{r.current_storage_tmc ?? '—'} / {r.gross_capacity_tmc ?? '—'}</td>
                      <td className="py-1.5 font-bold">{r.fill_pct != null ? `${r.fill_pct}%` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={`${CARD} overflow-x-auto`}>
              <h4 className="font-bold text-sm mb-2">Water Conservation Structure Layers</h4>
              <table className="w-full text-[11px] text-left">
                <thead><tr className="border-b border-slate-300 dark:border-slate-700 text-slate-500"><th className="py-1.5 pr-2">Category</th><th className="py-1.5 pr-2">Features</th><th className="py-1.5 pr-2">AP Coords</th><th className="py-1.5">Districts</th></tr></thead>
                <tbody>
                  {data.conservation_structures.map((c: any) => (
                    <tr key={c.source_file} className="border-b border-slate-200/50 dark:border-slate-800 last:border-0">
                      <td className="py-1.5 pr-2 font-semibold capitalize">{c.category}</td>
                      <td className="py-1.5 pr-2 font-mono">{Number(c.feature_count).toLocaleString()}</td>
                      <td className="py-1.5 pr-2 font-mono">{Number(c.valid_ap_coords).toLocaleString()}</td>
                      <td className="py-1.5">{c.distinct_districts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={`${CARD} overflow-x-auto`}>
              <h4 className="font-bold text-sm mb-2">Major & Medium Irrigation Projects</h4>
              <table className="w-full text-[11px] text-left">
                <thead><tr className="border-b border-slate-300 dark:border-slate-700 text-slate-500"><th className="py-1.5 pr-2">Project</th><th className="py-1.5 pr-2">River</th><th className="py-1.5 pr-2">% Done</th><th className="py-1.5">Status</th></tr></thead>
                <tbody>
                  {data.irrigation_projects.slice(0, 10).map((p: any, i: number) => (
                    <tr key={i} className="border-b border-slate-200/50 dark:border-slate-800 last:border-0">
                      <td className="py-1.5 pr-2 font-semibold">{p.project_name}</td>
                      <td className="py-1.5 pr-2">{p.river_source || '—'}</td>
                      <td className="py-1.5 pr-2">{p.pct_work_done ?? '—'}%</td>
                      <td className="py-1.5">{p.operational_status || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={`${CARD} overflow-x-auto`}>
              <h4 className="font-bold text-sm mb-2">Flood, Cyclone & Drought Events</h4>
              <table className="w-full text-[11px] text-left">
                <thead><tr className="border-b border-slate-300 dark:border-slate-700 text-slate-500"><th className="py-1.5 pr-2">Event</th><th className="py-1.5 pr-2">Type</th><th className="py-1.5 pr-2">Start</th><th className="py-1.5">Source</th></tr></thead>
                <tbody>
                  {data.disasters.slice(0, 10).map((d: any, i: number) => (
                    <tr key={i} className="border-b border-slate-200/50 dark:border-slate-800 last:border-0">
                      <td className="py-1.5 pr-2 font-semibold">{d.event_name}</td>
                      <td className="py-1.5 pr-2">{d.hazard_type}</td>
                      <td className="py-1.5 pr-2">{d.start_date || '—'}</td>
                      <td className="py-1.5">{d.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export const AquaGroundLivePanel: React.FC<{ initialDistrict?: string }> = ({ initialDistrict = '' }) => {
  const [district, setDistrict] = useState(initialDistrict);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = (d = district) => {
    setLoading(true);
    setError(null);
    v2Api
      .getAquaGroundOverview(d || undefined, 400)
      .then(setData)
      .catch((e: any) => setError(e?.message || 'Unable to load AquaGround database view.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (initialDistrict) setDistrict(initialDistrict);
  }, [initialDistrict]);

  useEffect(() => {
    load(district);
  }, [district]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Droplets className="h-5 w-5 text-sky-500" />
          <h3 className="font-extrabold text-sm sm:text-base">Real AP Groundwater, CGWB Wells & Aquifers</h3>
        </div>
        <DistrictFilterBar value={district} onChange={setDistrict} onRefresh={() => load()} loading={loading} />
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className={CARD}>
              <div className="flex justify-between mb-1"><span className="text-slate-500">CGWB Monitoring Wells</span><DataLabelBadge label={data.provenance.cgwb_wells.label} /></div>
              <p className="text-xl font-extrabold">{data.kpis.cgwb_wells_total}</p>
              <p className="text-[11px] text-slate-500">Avg depth: {data.kpis.avg_cgwb_depth_mbgl ?? '—'} m bgl</p>
            </div>
            <div className={CARD}>
              <span className="text-slate-500 block mb-1">High Risk (≥15 m bgl)</span>
              <p className="text-xl font-extrabold text-rose-500">{data.kpis.high_risk_wells_15m}</p>
              <p className="text-[11px] text-slate-500">Watch 8–15 m: {data.kpis.moderate_wells_8_15m} · Shallow: {data.kpis.healthy_wells_lt8m}</p>
            </div>
            <div className={CARD}>
              <div className="flex justify-between mb-1"><span className="text-slate-500">APWRIMS District Levels</span><DataLabelBadge label={data.provenance.district_levels.label} /></div>
              <p className="text-xl font-extrabold">{data.kpis.apwrims_districts_count}</p>
              <p className="text-[11px] text-slate-500">{data.kpis.apt_stations_count} APT stations · {data.kpis.aquifer_units_count} aquifer units</p>
            </div>
            <div className={CARD}>
              <span className="text-slate-500 block mb-1">Evidence Warning</span>
              <p className="text-[11px] font-bold leading-snug">{data.kpis.borewell_warning}</p>
            </div>
          </div>

          {/* Interactive Leaflet Map of CGWB Monitoring Wells */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#A7BACB]">
              <span className="font-semibold">CGWB Monitoring Wells Map ({data.district_filter})</span>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> &lt;8 m Shallow</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> 8–15 m Moderate</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> ≥15 m Stress</span>
              </div>
            </div>
            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-cyan-900/50 h-80 bg-slate-900">
              <MapContainer center={[16.3, 80.5]} zoom={6} style={{ height: '100%', width: '100%' }}>
                <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <WellBoundsController wells={data.cgwb_wells || []} />
                {(data.cgwb_wells || []).filter((w: any) => w.latitude && w.longitude).map((w: any) => (
                  <CircleMarker
                    key={`${w.well_id}-${w.observation_date || ''}`}
                    center={[w.latitude, w.longitude]}
                    radius={6}
                    pathOptions={{ color: depthColor(w.water_level_mbgl), fillOpacity: 0.8 }}
                  >
                    <Popup>
                      <div className="text-xs">
                        <strong>{w.well_name}</strong> ({w.well_id})<br />
                        {w.mandal ? `${w.mandal}, ` : ''}{w.district}<br />
                        Level: <strong>{w.water_level_mbgl ?? '—'} m bgl</strong> ({w.observation_date || 'Jan 2026'})<br />
                        {w.risk}
                      </div>
                    </Popup>
                  </CircleMarker>
                ))}
              </MapContainer>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-[#A7BACB] flex items-start gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-cyan-500" /> {data.private_borewells_note}
          </p>
        </>
      )}
    </div>
  );
};

export const AquaAgriLivePanel: React.FC<{
  initialDistrict?: string;
  externalDistrict?: string;
  onDistrictChange?: (d: string) => void;
}> = ({ initialDistrict = '', externalDistrict, onDistrictChange }) => {
  const [internalDistrict, setInternalDistrict] = useState(externalDistrict ?? initialDistrict);
  const district = externalDistrict !== undefined ? externalDistrict : internalDistrict;
  const setDistrict = (next: string) => {
    setInternalDistrict(next);
    onDistrictChange?.(next);
  };
  const [commodity, setCommodity] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = (d = district, c = commodity) => {
    setLoading(true);
    setError(null);
    v2Api
      .getAquaAgriOverview(d || undefined, c || undefined)
      .then(setData)
      .catch((e: any) => setError(e?.message || 'Unable to load AquaAgri database view.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (externalDistrict === undefined && initialDistrict) setInternalDistrict(initialDistrict);
  }, [externalDistrict, initialDistrict]);

  useEffect(() => {
    load(district, commodity);
  }, [district, commodity]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sprout className="h-5 w-5 text-emerald-500" />
          <h3 className="font-extrabold text-sm sm:text-base">Real AP Agriculture, Soil Moisture, Market & Irrigation Data</h3>
        </div>
        <DistrictFilterBar
          value={district}
          onChange={setDistrict}
          onRefresh={() => load()}
          loading={loading}
          extra={
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 text-emerald-500" />
              <input
                value={commodity}
                onChange={(e) => setCommodity(e.target.value)}
                placeholder="Filter crop (e.g. Paddy, Tomato)"
                className="bg-transparent text-xs font-semibold w-44 focus:outline-none"
              />
            </div>
          }
        />
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className={CARD}>
              <div className="flex justify-between mb-1"><span className="text-slate-500 font-semibold">Root-Zone Soil Moisture (30 cm)</span><DataLabelBadge label="Model estimate" /></div>
              <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">{data.kpis.soil_moisture_30cm_avg_pct != null ? `${data.kpis.soil_moisture_30cm_avg_pct}%` : '—'}</p>
              <p className="text-[11px] text-slate-500 mt-1">How wet the soil is where crop roots grow. Higher % means less irrigation is needed right now.</p>
            </div>
            <div className={`${CARD} md:col-span-2 bg-emerald-500/10 border-emerald-500/30 flex flex-col justify-center`}>
              <strong className="text-sm text-emerald-800 dark:text-emerald-300 mb-1">Simple Crop &amp; Water Advice</strong>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">{data.recommendation_note}</p>
            </div>
          </div>

          {data.soil_moisture.length > 0 && (
            <div className={CARD}>
              <h4 className="font-bold text-sm mb-1">Soil Moisture (%) Where Crop Roots Grow</h4>
              <p className="text-[11px] text-slate-500 mb-3">
                <strong>What this means:</strong> Compares soil wetness at 30 cm depth across districts. Below 25% is dry — prefer low-water crops or drip irrigation.
              </p>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.soil_moisture.slice(0, 26)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                    <XAxis dataKey="district" tick={{ fontSize: 9 }} interval={0} angle={-32} textAnchor="end" height={70} />
                    <YAxis tick={{ fontSize: 10 }} unit="%" />
                    <Tooltip />
                    <Bar dataKey="sm_30cm_pct" fill="#10B981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={`${CARD} overflow-x-auto`}>
              <h4 className="font-bold text-sm mb-1">Recent Market Prices (₹ per Quintal)</h4>
              <p className="text-[11px] text-slate-500 mb-2">
                <strong>What this means:</strong> Typical selling price reported at APMC markets (1 quintal = 100 kg).
              </p>
              <table className="w-full text-[11px] text-left">
                <thead><tr className="border-b border-slate-300 dark:border-slate-700 text-slate-500"><th className="py-1.5 pr-2">Crop</th><th className="py-1.5 pr-2">Market</th><th className="py-1.5 pr-2">Date</th><th className="py-1.5">Modal ₹</th></tr></thead>
                <tbody>
                  {data.market_prices.slice(0, 14).map((m: any, i: number) => (
                    <tr key={i} className="border-b border-slate-200/50 dark:border-slate-800 last:border-0">
                      <td className="py-1.5 pr-2 font-semibold">{m.commodity}</td>
                      <td className="py-1.5 pr-2">{m.market} ({m.district})</td>
                      <td className="py-1.5 pr-2">{m.arrival_date || '—'}</td>
                      <td className="py-1.5 font-bold">₹{m.modal_price ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={`${CARD} overflow-x-auto`}>
              <h4 className="font-bold text-sm mb-1">Irrigation Sources (Lakh Hectares)</h4>
              <p className="text-[11px] text-slate-500 mb-2">
                <strong>What this means:</strong> Area watered by canals, tanks, or wells. <em>Net</em> counts each field once; <em>Gross</em> counts fields watered across multiple seasons.
              </p>
              <table className="w-full text-[11px] text-left">
                <thead><tr className="border-b border-slate-300 dark:border-slate-700 text-slate-500"><th className="py-1.5 pr-2">District</th><th className="py-1.5 pr-2">Metric</th><th className="py-1.5 pr-2">Canals</th><th className="py-1.5 pr-2">Tanks</th><th className="py-1.5 pr-2">Wells</th><th className="py-1.5">Total</th></tr></thead>
                <tbody>
                  {data.irrigation_coverage.slice(0, 14).map((ir: any, i: number) => (
                    <tr key={i} className="border-b border-slate-200/50 dark:border-slate-800 last:border-0">
                      <td className="py-1.5 pr-2 font-semibold">{ir.district}</td>
                      <td className="py-1.5 pr-2 text-[10px]">{ir.metric_type.replace(' Irrigated Area', '')}</td>
                      <td className="py-1.5 pr-2">{ir.canals_lakh_ha ?? '—'}</td>
                      <td className="py-1.5 pr-2">{ir.tanks_lakh_ha ?? '—'}</td>
                      <td className="py-1.5 pr-2">{ir.wells_lakh_ha ?? '—'}</td>
                      <td className="py-1.5 font-bold">{ir.total_lakh_ha ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
