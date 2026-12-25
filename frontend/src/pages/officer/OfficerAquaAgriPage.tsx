import React, { useEffect, useState } from 'react';
import { BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Sprout, AlertTriangle } from 'lucide-react';
import { useVillage } from '../../hooks/useVillageContext';
import { portalApi } from '../../services/portalApi';
import { v3Api } from '../../services/v3Api';
import { DataLabelBadge } from '../../components/DataLabelBadge';
import { ModuleHeroBanner } from '../../components/ModuleHeroBanner';
import { AquaAgriLivePanel } from '../../components/StatewidePanels';
import { Phase3AIPanel } from '../../components/Phase3AIPanel';

export const OfficerAquaAgriPage: React.FC = () => {
  const { selectedVillage, selectedVillageId } = useVillage();
  const [activeDistrict, setActiveDistrict] = useState(selectedVillage?.location?.district || 'Srikakulam');
  const [data, setData] = useState<any>(null);
  const [allDistricts, setAllDistricts] = useState<any[]>([]);
  const [topCropNames, setTopCropNames] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedVillage?.location?.district) {
      setActiveDistrict(selectedVillage.location.district);
    }
  }, [selectedVillage?.location?.district]);

  useEffect(() => {
    v3Api
      .getAllDistrictCropRecommendations()
      .then((res) => setAllDistricts(res.districts || []))
      .catch(() => setAllDistricts([]));
  }, []);

  useEffect(() => {
    const row = allDistricts.find((d) => d.district.toLowerCase() === (activeDistrict || '').toLowerCase());
    if (row?.top_3) {
      setTopCropNames(new Set(row.top_3.map((c: any) => c.crop)));
    } else {
      setTopCropNames(new Set());
    }
  }, [activeDistrict, allDistricts]);

  useEffect(() => {
    if (!selectedVillageId) return;
    setError(null);
    portalApi
      .getAquaAgriPlanner(selectedVillageId)
      .then(setData)
      .catch((e: any) => setError(e?.message || 'Unable to load AquaAgri planning view.'));
  }, [selectedVillageId]);

  return (
    <div className="space-y-6">
      <ModuleHeroBanner
        image="agri"
        eyebrow="Officer Portal · AquaAgri"
        title="Smart Crop & Water Planning"
        subtitle={`${activeDistrict || selectedVillage?.name || ''} · Separate district-wise crop suitability, root-zone soil moisture, market prices, and irrigation sources.`}
      />

      <Phase3AIPanel mode="agri" externalDistrict={activeDistrict} onDistrictChange={setActiveDistrict} />

      {/* Separate Row for Every Single AP District */}
      {allDistricts.length > 0 && (
        <div className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 space-y-2.5 overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm">All {allDistricts.length} Districts — Separate Crop Plan</h3>
              <p className="text-[11px] text-slate-500 dark:text-[#A7BACB]">
                <strong>What this means:</strong> Each district gets its own crops and match % using its real soil moisture, groundwater depth, canal %, and rain. Click any row to focus the whole page on that district.
              </p>
            </div>
            <DataLabelBadge label="Model estimate" />
          </div>
          <table className="w-full text-[11px] text-left">
            <thead>
              <tr className="border-b border-slate-300 dark:border-slate-700 text-slate-500">
                <th className="py-2 pr-3">District</th>
                <th className="py-2 pr-3">Best Crops (Match %)</th>
                <th className="py-2 pr-3">Soil Moisture</th>
                <th className="py-2 pr-3">Groundwater</th>
                <th className="py-2 pr-3">Canal %</th>
                <th className="py-2">30d Rain</th>
              </tr>
            </thead>
            <tbody>
              {allDistricts.map((d) => {
                const isActive = d.district.toLowerCase() === (activeDistrict || '').toLowerCase();
                return (
                  <tr
                    key={d.district}
                    onClick={() => setActiveDistrict(d.district)}
                    className={`border-b border-slate-200/50 dark:border-slate-800 last:border-0 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-emerald-500/15 font-semibold'
                        : 'hover:bg-cyan-500/5'
                    }`}
                  >
                    <td className="py-2 pr-3 font-bold whitespace-nowrap">{d.district}</td>
                    <td className="py-2 pr-3">
                      <div className="flex flex-wrap gap-1.5">
                        {(d.top_3 || []).map((c: any, idx: number) => (
                          <span
                            key={c.crop}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              idx === 0
                                ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-200/70 dark:bg-[#102B40] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {c.crop} {c.score}%
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-2 pr-3 font-mono">{d.soil_moisture_30cm_pct != null ? `${d.soil_moisture_30cm_pct}%` : '—'}</td>
                    <td className="py-2 pr-3 font-mono">{d.groundwater_depth_mbgl != null ? `${d.groundwater_depth_mbgl} m` : '—'}</td>
                    <td className="py-2 pr-3 font-mono">{d.canal_irrigation_pct != null ? `${d.canal_irrigation_pct}%` : '—'}</td>
                    <td className="py-2 font-mono">{d.rainfall_30d_mm != null ? `${d.rainfall_30d_mm} mm` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AquaAgriLivePanel externalDistrict={activeDistrict} onDistrictChange={setActiveDistrict} />

      {error && (
        <div className="rounded-2xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      {data && (
        <div className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 space-y-2">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-sm">
              Crop Water Need Comparison — {activeDistrict || 'AP'} (mm per season)
            </h3>
            <DataLabelBadge label="Model estimate" />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-[#A7BACB]">
            <strong>What this means:</strong> Shows how much water each crop needs in one growing season. Green bars highlight the top recommended crops for <strong>{activeDistrict || 'this district'}</strong>; lower bars save more water.
          </p>
          <div className="h-64 pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.crops}>
                <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                <XAxis dataKey="crop" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" height={55} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="water_req_mm" radius={[6, 6, 0, 0]}>
                  {(data.crops || []).map((entry: any, i: number) => (
                    <Cell
                      key={`cell-${i}`}
                      fill={topCropNames.has(entry.crop) ? '#10B981' : '#64748b88'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
