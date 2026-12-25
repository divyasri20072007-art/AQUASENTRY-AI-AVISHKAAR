import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CloudRain,
  Database,
  Droplets,
  FileWarning,
  Radar,
  Sprout,
  Waves,
} from 'lucide-react';
import { useVillage } from '../../hooks/useVillageContext';
import { portalApi } from '../../services/portalApi';
import { v3Api } from '../../services/v3Api';
import { DataLabelBadge } from '../../components/DataLabelBadge';
import { ModuleHeroBanner } from '../../components/ModuleHeroBanner';

export const OfficerDashboardPage: React.FC = () => {
  const { selectedVillage, selectedVillageId } = useVillage();
  const [waterForecast, setWaterForecast] = useState<any>(null);
  const [compStats, setCompStats] = useState<any>(null);
  const [budget, setBudget] = useState<any>(null);
  const [gw, setGw] = useState<any>(null);
  const [shared, setShared] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedVillageId) return;
    setError(null);
    const dist = selectedVillage?.location?.district || 'Srikakulam';
    Promise.all([
      v3Api.getWaterForecast(dist).catch(() => null),
      portalApi.getComplaintStats(),
      portalApi.getAquaWaterBudget(selectedVillageId),
      portalApi.getAquaGroundSummary(selectedVillageId),
      v3Api.getSharedIntelligence(dist).catch(() => null),
    ])
      .then(([wf, cs, b, g, sh]) => {
        setWaterForecast(wf);
        setCompStats(cs);
        setBudget(b);
        setGw(g);
        setShared(sh);
      })
      .catch((e: any) => setError(e?.message || 'Unable to load Officer Dashboard.'));
  }, [selectedVillageId, selectedVillage?.location?.district]);

  const base = waterForecast?.baseline;
  const fillPct: number | null = base?.combined_fill_pct ?? null;
  const totalCurTmc =
    base != null
      ? Number(((base.reservoir_storage_tmc || 0) + (base.mi_tank_storage_tmc || 0)).toFixed(2))
      : null;
  const totalCapTmc =
    base != null
      ? Number(((base.reservoir_capacity_tmc || 0) + (base.mi_tank_capacity_tmc || 0)).toFixed(2))
      : null;
  const waterBarColor =
    fillPct == null
      ? 'bg-slate-400/40'
      : fillPct >= 60
      ? 'bg-gradient-to-r from-cyan-400 to-emerald-400'
      : fillPct >= 30
      ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
      : 'bg-gradient-to-r from-rose-500 to-orange-400';

  return (
    <div className="space-y-5">
      <ModuleHeroBanner
        image="river"
        eyebrow="Officer Portal · Dashboard"
        title={`Command Overview — ${selectedVillage?.name || 'Village'}`}
        subtitle="Unified village water availability, groundwater monitoring, and complaints."
      />

      <div className="space-y-6">
        {error && (
          <div className="rounded-2xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-xs text-slate-500 dark:text-[#A7BACB] font-semibold">Water Availability</span>
              <DataLabelBadge label={fillPct != null ? 'Official estimate' : 'Unavailable'} />
            </div>
            <p className="text-2xl font-extrabold">
              {fillPct != null ? `${fillPct}%` : '—'}
            </p>
            {fillPct != null && (
              <div className="mt-2 h-2 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${waterBarColor}`}
                  style={{ width: `${Math.max(2, Math.min(100, fillPct))}%` }}
                />
              </div>
            )}
            <p className="text-[11px] text-slate-500 mt-1.5">
              {fillPct != null && totalCurTmc != null && totalCapTmc != null
                ? `${totalCurTmc} / ${totalCapTmc} TMC · ${waterForecast?.district || selectedVillage?.location?.district || ''}`
                : 'No reservoir or tank storage data available'}
            </p>
          </div>

          <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-xs text-slate-500 dark:text-[#A7BACB] font-semibold">Total Complaints</span>
              <DataLabelBadge label="Measured" />
            </div>
            <p className="text-2xl font-extrabold">{compStats?.total ?? '—'}</p>
            <p className="text-[11px] text-slate-500 mt-1">
              {compStats ? `${compStats.geotagged_count} geotagged · ${compStats.by_status?.submitted || 0} new` : 'Loading...'}
            </p>
          </div>

          <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-xs text-slate-500 dark:text-[#A7BACB] font-semibold">Latest GW Depth</span>
              <DataLabelBadge label={gw?.latest_observation?.label || 'Unavailable'} />
            </div>
            <p className="text-2xl font-extrabold">
              {gw?.latest_observation?.water_level_mbgl ?? '—'} {gw?.latest_observation ? 'm bgl' : ''}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">{gw?.borewell_risk || 'Unavailable'}</p>
          </div>
        </div>

        <div className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
          <h3 className="font-bold text-sm mb-3">Officer Modules</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs font-bold">
            <Link to="/officer/aquawater" className="p-3.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 flex items-center gap-2"><Waves className="h-4 w-4 text-cyan-500" /> AquaWater</Link>
            <Link to="/officer/aquaground" className="p-3.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 flex items-center gap-2"><Droplets className="h-4 w-4 text-sky-500" /> AquaGround</Link>
            <Link to="/officer/aquaagri" className="p-3.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 flex items-center gap-2"><Sprout className="h-4 w-4 text-emerald-500" /> AquaAgri</Link>
            <Link to="/officer/complaints" className="p-3.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 flex items-center gap-2"><FileWarning className="h-4 w-4 text-amber-500" /> Complaints</Link>
            <Link to="/officer/data" className="p-3.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 flex items-center gap-2"><Database className="h-4 w-4 text-indigo-400" /> Data Mgmt</Link>
          </div>
        </div>

        <div className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
          <h3 className="font-bold text-sm mb-3">Quick Jump to Integrated Intelligence Engines</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-semibold">
            <Link to="/officer/aquawater?tab=predict" className="p-3 rounded-xl bg-slate-100 dark:bg-[#102B40] hover:border-cyan-400 border border-transparent flex items-center gap-2"><CloudRain className="h-4 w-4 text-teal-400" /> AquaPredict</Link>
            <Link to="/officer/aquaground?tab=locate" className="p-3 rounded-xl bg-slate-100 dark:bg-[#102B40] hover:border-cyan-400 border border-transparent flex items-center gap-2"><Radar className="h-4 w-4 text-sky-400" /> AquaLocate</Link>
          </div>
        </div>

        {shared && (
          <div className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-cyan-500/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-sm">
                Cross-Module Water Intelligence — {shared.district} District
              </h3>
              <span className="text-[10px] font-semibold text-slate-500">{shared.resolution_note}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {(shared.cross_module_insights || []).map((ins: any, i: number) => (
                <div key={i} className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-cyan-600 dark:text-[#00C8E8]">{ins.link}</span>
                    <DataLabelBadge label={ins.label} />
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-[#A7BACB] leading-relaxed">{ins.finding}</p>
                </div>
              ))}
            </div>
            {shared.missing_inputs?.length > 0 && (
              <p className="text-[10px] text-amber-600 dark:text-amber-400">
                Missing inputs: {shared.missing_inputs.join(' · ')}
              </p>
            )}
          </div>
        )}

        {budget?.phase_note && (
          <p className="text-[11px] text-slate-500 dark:text-[#A7BACB]">{budget.phase_note}</p>
        )}
      </div>
    </div>
  );
};
