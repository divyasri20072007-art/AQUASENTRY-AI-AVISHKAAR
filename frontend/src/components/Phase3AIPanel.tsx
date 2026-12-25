import React, { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { BrainCircuit, Sparkles } from 'lucide-react';
import { v3Api } from '../services/v3Api';
import { DataLabelBadge } from './DataLabelBadge';
import { DistrictFilterBar } from './DistrictFilterBar';

import { useVillage } from '../hooks/useVillageContext';

const CARD = 'rounded-2xl p-4 sm:p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50';

export const Phase3AIPanel: React.FC<{
  mode: 'water' | 'ground' | 'agri';
  externalDistrict?: string;
  onDistrictChange?: (d: string) => void;
}> = ({ mode, externalDistrict, onDistrictChange }) => {
  const { selectedVillage } = useVillage();
  const [internalDistrict, setInternalDistrict] = useState(
    externalDistrict || selectedVillage?.location?.district || 'Srikakulam'
  );
  const district = externalDistrict !== undefined ? externalDistrict : internalDistrict;
  const setDistrict = (next: string) => {
    setInternalDistrict(next);
    onDistrictChange?.(next);
  };
  const [status, setStatus] = useState<any>(null);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (externalDistrict === undefined && selectedVillage?.location?.district) {
      setInternalDistrict(selectedVillage.location.district);
    }
  }, [externalDistrict, selectedVillage?.location?.district]);

  useEffect(() => {
    v3Api.getModelStatus().then(setStatus).catch(() => null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const fn =
      mode === 'ground'
        ? v3Api.getGroundwaterRisk(district || undefined)
        : mode === 'agri'
        ? v3Api.getCropRecommendations(district || 'Srikakulam')
        : v3Api.getWaterForecast(district || 'Srikakulam');
    fn.then((res) => {
      if (!cancelled) setData(res);
    })
      .catch(() => {
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, district]);

  return (
    <div className={`${CARD} space-y-4 border-cyan-500/40`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BrainCircuit className="h-5 w-5 text-cyan-500" />
          <h3 className="font-extrabold text-sm">
            {mode === 'ground'
              ? 'ML Screening — Groundwater Risk & Depth'
              : mode === 'agri'
              ? 'AI Advisory — Water-Smart Crop Suitability Ranker'
              : 'Water Forecast — 30-Day Surface Storage Projection'}
          </h3>
          <DataLabelBadge label="Model estimate" />
        </div>
        <DistrictFilterBar value={district} onChange={setDistrict} showHierarchy={false} />
      </div>

      {mode === 'ground' && status?.ready && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
          <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-[#102B40]">
            <span className="text-slate-500">CV5 Depth MAE</span>
            <p className="font-extrabold text-sm">{status.depth_regressor_cv5.mae_m} m</p>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-[#102B40]">
            <span className="text-slate-500">CV5 Depth R²</span>
            <p className="font-extrabold text-sm">{status.depth_regressor_cv5.r2}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-[#102B40]">
            <span className="text-slate-500">Risk Clf Accuracy</span>
            <p className="font-extrabold text-sm">{Math.round(status.risk_classifier_cv5.accuracy * 100)}%</p>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-[#102B40]">
            <span className="text-slate-500">Training Wells</span>
            <p className="font-extrabold text-sm">{status.samples_used} CGWB</p>
          </div>
        </div>
      )}

      {mode === 'ground' && data?.predictions && (
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] text-left">
            <thead>
              <tr className="border-b border-slate-300 dark:border-slate-700 text-slate-500">
                <th className="py-1.5 pr-2">District</th>
                <th className="py-1.5 pr-2">ML Depth (m bgl)</th>
                <th className="py-1.5 pr-2">P(≥8 m Risk)</th>
                <th className="py-1.5 pr-2">Band</th>
                <th className="py-1.5">Actual CGWB Avg</th>
              </tr>
            </thead>
            <tbody>
              {data.predictions.slice(0, 10).map((p: any) => (
                <tr key={p.district} className="border-b border-slate-200/50 dark:border-slate-800 last:border-0">
                  <td className="py-1.5 pr-2 font-semibold">{p.district}</td>
                  <td className="py-1.5 pr-2 font-mono">{p.predicted_cgwb_depth_mbgl ?? '—'}</td>
                  <td className="py-1.5 pr-2 font-mono">{p.risk_probability_ge8m != null ? `${Math.round(p.risk_probability_ge8m * 100)}%` : '—'}</td>
                  <td className="py-1.5 pr-2 font-bold">{p.risk_band}</td>
                  <td className="py-1.5 font-mono">{p.actual_cgwb_avg_mbgl ?? '—'} m</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'agri' && data?.recommendations && (
        <div className={`space-y-2.5 transition-opacity ${loading ? 'opacity-60' : 'opacity-100'}`}>
          {data.inputs && (
            <p className="text-[11px] text-slate-500 dark:text-[#A7BACB]">
              Based on <strong>{data.district}</strong>: Soil Moisture{' '}
              <strong>{data.inputs.soil_moisture_30cm_pct != null ? `${data.inputs.soil_moisture_30cm_pct}%` : '—'}</strong> ·
              Groundwater{' '}
              <strong>{data.inputs.groundwater_depth_mbgl != null ? `${data.inputs.groundwater_depth_mbgl} m bgl` : '—'}</strong> ·
              Canal Irrigation{' '}
              <strong>{data.inputs.canal_irrigation_pct != null ? `${data.inputs.canal_irrigation_pct}%` : '—'}</strong> ·
              30-Day Rain{' '}
              <strong>{data.inputs.rainfall_30d_mm != null ? `${data.inputs.rainfall_30d_mm} mm` : '—'}</strong>
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            {data.recommendations.slice(0, 4).map((c: any) => (
              <div key={c.crop} className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40] space-y-1">
                <div className="flex justify-between items-center gap-1">
                  <span className="font-bold">{c.crop}</span>
                  <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">{c.suitability_score}%</span>
                </div>
                <p className="text-[10px] font-semibold text-cyan-600 dark:text-[#00C8E8]">{c.tier} · {c.water_req_mm} mm</p>
                <p className="text-[10px] text-slate-500">{c.reasons?.[0] || ''}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'water' && data?.projection_30d && (
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.projection_30d}>
              <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
              <XAxis dataKey="day" tick={{ fontSize: 10 }} label={{ value: 'Day', position: 'insideBottomRight', fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} unit="%" domain={[0, 100]} />
              <Tooltip />
              <Line type="monotone" dataKey="projected_fill_pct" stroke="#00C8E8" strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <p className="text-[10px] text-slate-500 flex items-center gap-1.5">
        <Sparkles className="h-3 w-3 text-cyan-500 shrink-0" />
        {mode === 'ground' ? data?.caveat : mode === 'agri' ? data?.disclaimer : data?.methodology}
      </p>
    </div>
  );
};
