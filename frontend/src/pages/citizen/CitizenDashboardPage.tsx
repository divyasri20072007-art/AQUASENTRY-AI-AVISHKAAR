import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Droplets, MessageSquareText, Sprout, Waves, RefreshCw, UserCheck } from 'lucide-react';
import { useVillage } from '../../hooks/useVillageContext';
import { usePortal } from '../../hooks/usePortalContext';
import { getT, riskTextSimple } from '../../i18n/translations';
import { portalApi } from '../../services/portalApi';
import { v2Api } from '../../services/v2Api';
import { DataLabelBadge } from '../../components/DataLabelBadge';
import { ModuleHeroBanner } from '../../components/ModuleHeroBanner';

export const CitizenDashboardPage: React.FC = () => {
  const { selectedVillage, selectedVillageId } = useVillage();
  const { language } = usePortal();
  const t = getT(language);

  const [budget, setBudget] = useState<any>(null);
  const [gw, setGw] = useState<any>(null);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [distStats, setDistStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!selectedVillageId) return;
    setLoading(true);
    setError(null);
    const dist = selectedVillage?.location?.district || undefined;
    try {
      const [b, g, c, w2, g2, a2] = await Promise.all([
        portalApi.getAquaWaterBudget(selectedVillageId),
        portalApi.getAquaGroundSummary(selectedVillageId),
        portalApi.listComplaints({ village_id: selectedVillageId }),
        v2Api.getAquaWaterOverview(dist).catch(() => null),
        v2Api.getAquaGroundOverview(dist, 100).catch(() => null),
        v2Api.getAquaAgriOverview(dist).catch(() => null),
      ]);
      setBudget(b);
      setGw(g);
      setComplaints(c);
      setDistStats({ dist: dist || 'Andhra Pradesh', w2, g2, a2 });
    } catch (e: any) {
      setError(e?.message || 'Unable to load village dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [selectedVillageId]);

  const rainMetric = budget?.metrics?.find((m: any) => m.key === 'rainfall_30d_mm');
  const activeCount = complaints.filter((c) => c.status !== 'resolved' && c.status !== 'rejected').length;

  return (
    <div className="space-y-6">
      <ModuleHeroBanner
        image="river"
        eyebrow={t.citizenPortal}
        title={`${selectedVillage?.name || ''} — ${t.waterOverview}`}
        subtitle={`${selectedVillage?.location?.mandal || ''}, ${selectedVillage?.location?.district || ''} ${language === 'te' ? 'జిల్లా, ఆంధ్రప్రదేశ్' : 'District, Andhra Pradesh'}`}
        rightSlot={
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 border border-cyan-300/40 text-white backdrop-blur-md cursor-pointer transition-all"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> {t.refresh}
          </button>
        }
      />

      {error && (
        <div className="rounded-2xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/40 p-4 text-sm flex items-start gap-2.5">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">{t.backendErr}</p>
            <p className="text-xs mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Clean 2-Card Summary (Est. Daily Demand & Storage Buffer REMOVED as requested) */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-[#A7BACB]">{t.rain30d}</span>
              <DataLabelBadge label={rainMetric?.label || 'Unavailable'} />
            </div>
            <p className="text-3xl font-extrabold">{rainMetric?.value ?? '—'} {rainMetric?.value != null ? (language === 'te' ? 'మి.మీ.' : 'mm') : ''}</p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1.5 leading-snug">{t.rain30dHint}</p>
            <p className="text-[10px] text-slate-400 mt-1">{rainMetric?.source}</p>
          </div>

          <div className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-[#A7BACB]">{t.gwDepth}</span>
              <DataLabelBadge label={gw?.latest_observation?.label || 'Unavailable'} />
            </div>
            <p className="text-3xl font-extrabold">
              {gw?.latest_observation?.water_level_mbgl ?? '—'}{' '}
              {gw?.latest_observation ? (language === 'te' ? 'మీ. లోతు' : 'm bgl') : ''}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1.5 leading-snug">{t.gwDepthHint}</p>
            <p className="text-[10px] text-slate-400 mt-1">
              {gw?.latest_observation ? `${t.observed}: ${gw.latest_observation.observation_date}` : t.noWellReading}
            </p>
          </div>
        </div>
      )}

      {/* Alerts & Quick Citizen Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
          <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" /> {t.importantAlerts}
          </h3>
          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40] flex items-start justify-between gap-2">
              <div>
                <p className="font-bold">{t.borewellAdvisory}</p>
                <p className="text-slate-600 dark:text-[#A7BACB] mt-0.5 leading-relaxed">
                  {riskTextSimple(gw?.latest_observation?.water_level_mbgl, language)}
                </p>
              </div>
              <DataLabelBadge label={gw?.latest_observation?.label || 'Unavailable'} />
            </div>
            <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40] flex items-start justify-between gap-2">
              <div>
                <p className="font-bold">{t.openComplaints}</p>
                <p className="text-slate-600 dark:text-[#A7BACB] mt-0.5">
                  {activeCount} {t.activeComplaintsNote}
                </p>
              </div>
              <DataLabelBadge label="Measured" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
          <h3 className="font-bold text-sm mb-3">{t.quickActions}</h3>
          <div className="grid grid-cols-2 gap-2.5">
            <Link to="/citizen/agri" className="p-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 flex items-center gap-2 text-xs font-bold">
              <Sprout className="h-4 w-4 text-emerald-500 shrink-0" /> {t.qaAgri}
            </Link>
            <Link to="/citizen/water" className="p-3 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 flex items-center gap-2 text-xs font-bold">
              <Waves className="h-4 w-4 text-cyan-500 shrink-0" /> {t.qaWater}
            </Link>
            <Link to="/citizen/complaints" className="p-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 flex items-center gap-2 text-xs font-bold">
              <Droplets className="h-4 w-4 text-amber-500 shrink-0" /> {t.qaComplaints}
            </Link>
            <Link to="/citizen/assistant" className="p-3 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 flex items-center gap-2 text-xs font-bold">
              <MessageSquareText className="h-4 w-4 text-sky-500 shrink-0" /> {t.qaAssistant}
            </Link>
            <Link to="/citizen/profile" className="p-3 rounded-xl bg-slate-500/10 hover:bg-slate-500/20 border border-slate-500/30 flex items-center gap-2 text-xs font-bold col-span-2">
              <UserCheck className="h-4 w-4 text-slate-400 shrink-0" /> {t.qaProfile}
            </Link>
          </div>
        </div>
      </div>

      {distStats && (distStats.w2 || distStats.g2 || distStats.a2) && (
        <div className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-sm">{t.districtSnapshot} — {distStats.dist}</h3>
            <DataLabelBadge label="Official estimate" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40] space-y-1">
              <span className="text-slate-500">{t.miTankFill}</span>
              <p className="text-lg font-extrabold">{distStats.w2?.kpis?.mi_tank_fill_pct != null ? `${distStats.w2.kpis.mi_tank_fill_pct}%` : '—'}</p>
              <p className="text-[10px] text-slate-500 leading-snug">{t.miTankHint}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40] space-y-1">
              <span className="text-slate-500">{t.avgCgwbDepth}</span>
              <p className="text-lg font-extrabold">{distStats.g2?.kpis?.avg_cgwb_depth_mbgl != null ? `${distStats.g2.kpis.avg_cgwb_depth_mbgl} m` : '—'}</p>
              <p className="text-[10px] text-slate-500 leading-snug">{t.avgWellHint}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40] space-y-1">
              <span className="text-slate-500">{t.soilMoist30}</span>
              <p className="text-lg font-extrabold">{distStats.a2?.kpis?.soil_moisture_30cm_avg_pct != null ? `${distStats.a2.kpis.soil_moisture_30cm_avg_pct}%` : '—'}</p>
              <p className="text-[10px] text-slate-500 leading-snug">{t.soilMoistHint}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40] space-y-1">
              <span className="text-slate-500">{t.highRiskWells}</span>
              <p className="text-lg font-extrabold">{distStats.g2?.kpis?.high_risk_wells_15m ?? '—'}</p>
              <p className="text-[10px] text-slate-500 leading-snug">{t.deepWellsHint}</p>
            </div>
          </div>
        </div>
      )}

      {/* Simple Data Label Meaning Guide */}
      <div className="rounded-2xl p-4 bg-white/80 dark:bg-[#0D253A]/80 border border-slate-200 dark:border-cyan-900/50 space-y-2.5 text-xs">
        <p className="font-bold text-slate-700 dark:text-[#F1F7FC]">{t.labelLegendTitle}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="flex items-start gap-2"><DataLabelBadge label="Measured" /><span className="text-[11px] text-slate-600 dark:text-[#A7BACB] leading-snug">{t.legendMeasured}</span></div>
          <div className="flex items-start gap-2"><DataLabelBadge label="Official estimate" /><span className="text-[11px] text-slate-600 dark:text-[#A7BACB] leading-snug">{t.legendOfficial}</span></div>
          <div className="flex items-start gap-2"><DataLabelBadge label="Model estimate" /><span className="text-[11px] text-slate-600 dark:text-[#A7BACB] leading-snug">{t.legendModel}</span></div>
          <div className="flex items-start gap-2"><DataLabelBadge label="Unavailable" /><span className="text-[11px] text-slate-600 dark:text-[#A7BACB] leading-snug">{t.legendUnavailable}</span></div>
        </div>
      </div>

      <div className="rounded-2xl p-4 bg-sky-50/70 dark:bg-[#0B2336] border border-sky-200 dark:border-cyan-900/50 text-xs text-slate-700 dark:text-[#A7BACB]">
        {t.freshnessNote}
      </div>
    </div>
  );
};
