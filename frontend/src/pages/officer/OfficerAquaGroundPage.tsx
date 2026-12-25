import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Droplets, Info, Radar, RefreshCw } from 'lucide-react';
import { useVillage } from '../../hooks/useVillageContext';
import { useVoiceGuidance } from '../../hooks/useVoiceGuidance';
import { portalApi } from '../../services/portalApi';
import { v2Api } from '../../services/v2Api';
import { v3Api } from '../../services/v3Api';
import { DataLabelBadge } from '../../components/DataLabelBadge';
import { ModuleHeroBanner } from '../../components/ModuleHeroBanner';
import { PortalTabs, type PortalTabItem, usePortalTab } from '../../components/PortalTabs';
import { LocatePage } from '../LocatePage';
import { AquaGroundLivePanel } from '../../components/StatewidePanels';
import { Phase3AIPanel } from '../../components/Phase3AIPanel';

const AQUAGROUND_TABS: PortalTabItem[] = [
  { id: 'summary', label: 'Summary & Availability', icon: Droplets },
  { id: 'locate', label: 'AquaLocate (GWP)', icon: Radar, badge: 'GIS' },
];

const SYNC_TIME_KEY = 'aquasentry_aquaground_last_sync';

function evaluateGroundwaterAvailability(district: string, gwOverview: any, gwRisk: any) {
  const kpis = gwOverview?.kpis;
  const distRow = gwOverview?.district_levels?.[0];
  const pred = gwRisk?.predictions?.[0];

  const avgCgwb = kpis?.avg_cgwb_depth_mbgl as number | null | undefined;
  const apwrimsDepth = distRow?.current_mbgl as number | null | undefined;
  const availTmc = distRow?.available_gw_tmc as number | null | undefined;
  const totalWells = kpis?.cgwb_wells_total ?? 0;
  const healthyWells = kpis?.healthy_wells_lt8m ?? 0;
  const watchWells = kpis?.moderate_wells_8_15m ?? 0;
  const highWells = kpis?.high_risk_wells_15m ?? 0;
  const riskProb = pred?.risk_probability_ge8m as number | null | undefined;
  const predDepth = pred?.predicted_cgwb_depth_mbgl as number | null | undefined;

  const refDepth = avgCgwb ?? apwrimsDepth ?? predDepth ?? null;
  if (refDepth === null && totalWells === 0) {
    return {
      status: 'unavailable' as const,
      headline: `Groundwater availability prediction unavailable for ${district} District.`,
      reason: `No verified CGWB monitoring wells or APWRIMS district groundwater level records matched ${district}.`,
      label: 'Unavailable' as const,
    };
  }

  const parts: string[] = [];
  if (avgCgwb != null && totalWells > 0) {
    parts.push(`CGWB average depth is ${avgCgwb} m bgl across ${totalWells} wells (${healthyWells} shallow <8 m, ${watchWells} moderate 8–15 m, ${highWells} stressed ≥15 m)`);
  }
  if (apwrimsDepth != null) {
    parts.push(`APWRIMS district level is ${apwrimsDepth} m bgl${availTmc != null ? ` with ${availTmc} TMC available groundwater` : ''}`);
  }
  if (predDepth != null && riskProb != null) {
    parts.push(`ML model predicts ${predDepth} m bgl with ${Math.round(riskProb * 100)}% probability of exceeding 8 m risk depth`);
  }

  const isLow = (refDepth !== null && refDepth >= 15) || (totalWells > 0 && highWells / totalWells >= 0.25) || (riskProb != null && riskProb >= 0.65);
  const isModerate = !isLow && ((refDepth !== null && refDepth >= 8) || (totalWells > 0 && (watchWells + highWells) / totalWells >= 0.35) || (riskProb != null && riskProb >= 0.35));

  if (isLow) {
    return {
      status: 'low' as const,
      headline: `Low groundwater availability (high depletion stress) predicted in ${district} District.`,
      reason: `${parts.join('; ')}. Avoid deep new borewells without local pump testing and prioritize artificial recharge.`,
      label: 'Model estimate' as const,
    };
  }

  if (isModerate) {
    return {
      status: 'moderate' as const,
      headline: `Moderate groundwater availability predicted in ${district} District — monitor extraction carefully.`,
      reason: `${parts.join('; ')}. Promote drip/sprinkler irrigation and check-dam recharge before peak summer.`,
      label: 'Model estimate' as const,
    };
  }

  return {
    status: 'available' as const,
    headline: `Groundwater is available at shallow depth in ${district} District${availTmc != null ? ` (${availTmc} TMC estimated district storage)` : ''}.`,
    reason: `${parts.join('; ')}. Always confirm site-specific yield with a local field survey before drilling.`,
    label: 'Model estimate' as const,
  };
}

export const OfficerAquaGroundPage: React.FC = () => {
  const { activeTab, setActiveTab } = usePortalTab(AQUAGROUND_TABS, 'summary');
  const { selectedVillage, selectedVillageId } = useVillage();
  const { guideAction } = useVoiceGuidance();
  const [data, setData] = useState<any>(null);
  const [gwOverview, setGwOverview] = useState<any>(null);
  const [gwRisk, setGwRisk] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SYNC_TIME_KEY);
    } catch {
      return null;
    }
  });
  const [refreshTick, setRefreshTick] = useState(0);

  const activeDistrict = selectedVillage?.location?.district || 'Srikakulam';

  const loadData = useCallback(async () => {
    if (!selectedVillageId) return;
    setError(null);
    const [sum, ov, rk] = await Promise.all([
      portalApi.getAquaGroundSummary(selectedVillageId).catch((e: any) => {
        setError(e?.message || 'Unable to load AquaGround village summary.');
        return null;
      }),
      v2Api.getAquaGroundOverview(activeDistrict, 400).catch(() => null),
      v3Api.getGroundwaterRisk(activeDistrict).catch(() => null),
    ]);
    setData(sum);
    setGwOverview(ov);
    setGwRisk(rk);
  }, [selectedVillageId, activeDistrict]);

  useEffect(() => {
    if (activeTab !== 'summary') return;
    loadData();
  }, [activeTab, loadData]);

  const handleSynchronise = async () => {
    setSyncing(true);
    setSyncMsg(null);
    guideAction('sync_started');
    try {
      let weatherOk = true;
      let syncNote = '';
      try {
        const res = await v2Api.syncOpenMeteo(6);
        weatherOk = res?.status === 'SYNC_SUCCESS' || res?.status === 'SYNC_PARTIAL';
        syncNote = weatherOk
          ? `Weather forecast synced (${res.synced_rows ?? 0} rows)`
          : `Live weather sync returned ${res?.status || 'FAILED'}`;
      } catch (e: any) {
        weatherOk = false;
        syncNote = `Weather API unreachable (${e?.message || 'offline'}) — database records refreshed`;
      }
      await loadData();
      setRefreshTick((n) => n + 1);
      const stamp = new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
      setLastSyncedAt(stamp);
      try {
        localStorage.setItem(SYNC_TIME_KEY, stamp);
      } catch {}
      setSyncMsg({
        ok: weatherOk,
        text: `${syncNote} at ${stamp}.`,
      });
      guideAction(weatherOk ? 'sync_success' : 'sync_failed');
    } catch (e: any) {
      setSyncMsg({ ok: false, text: `Synchronise failed: ${e?.message || 'Unknown error'}` });
      guideAction('sync_failed');
    } finally {
      setSyncing(false);
    }
  };

  const availability = evaluateGroundwaterAvailability(activeDistrict, gwOverview, gwRisk);

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <ModuleHeroBanner
          image="groundwater"
          eyebrow="Officer Portal · AquaGround"
          title="Groundwater, Aquifer, Monitoring & AquaLocate"
          subtitle={`${selectedVillage?.name || 'Village'} · Levels (m bgl), availability screening, borewell risk warnings & GWP spatial analysis.`}
          rightSlot={
            <div className="flex flex-col items-end gap-1">
              <button
                type="button"
                onClick={handleSynchronise}
                disabled={syncing}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-extrabold shadow-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Synchronising...' : 'Synchronise'}
              </button>
              <span className="text-[11px] text-cyan-100/90">
                Last synced: <strong className="text-white">{lastSyncedAt || 'Not synced yet'}</strong>
              </span>
            </div>
          }
        />
        {syncMsg && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center gap-2 ${
              syncMsg.ok
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
            }`}
          >
            {syncMsg.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
            <span>{syncMsg.text}</span>
          </div>
        )}
        <PortalTabs tabs={AQUAGROUND_TABS} activeTab={activeTab} onChange={setActiveTab} ariaLabel="AquaGround sections" />
      </div>

      {activeTab === 'locate' && <LocatePage />}

      {activeTab === 'summary' && (
        <div className="space-y-6">
          {/* Highlighted Groundwater Availability Prediction Banner */}
          {(gwOverview || gwRisk) && (
            <div
              className={`rounded-2xl p-5 border-2 shadow-lg transition-colors ${
                availability.status === 'available'
                  ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-950 dark:text-emerald-100'
                  : availability.status === 'moderate'
                  ? 'bg-amber-500/15 border-amber-500/60 text-amber-950 dark:text-amber-100'
                  : availability.status === 'low'
                  ? 'bg-rose-500/15 border-rose-500/60 text-rose-950 dark:text-rose-100'
                  : 'bg-slate-500/15 border-slate-500/40 text-slate-900 dark:text-slate-100'
              }`}
              role="status"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-3">
                  {availability.status === 'available' ? (
                    <CheckCircle2 className="h-6 w-6 text-emerald-500 shrink-0 mt-0.5" />
                  ) : availability.status === 'low' ? (
                    <AlertTriangle className="h-6 w-6 text-rose-500 shrink-0 mt-0.5" />
                  ) : availability.status === 'moderate' ? (
                    <AlertTriangle className="h-6 w-6 text-amber-500 shrink-0 mt-0.5" />
                  ) : (
                    <Info className="h-6 w-6 text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">
                      Groundwater Availability Prediction
                    </p>
                    <p className="text-base sm:text-lg font-extrabold leading-snug">
                      {availability.headline}
                    </p>
                    <p className="text-xs sm:text-sm opacity-90 leading-relaxed">
                      <strong>Reason:</strong> {availability.reason}
                    </p>
                  </div>
                </div>
                <DataLabelBadge label={availability.label} />
              </div>
            </div>
          )}

          <Phase3AIPanel key={`ml-${refreshTick}`} mode="ground" />
          <AquaGroundLivePanel key={`live-${refreshTick}`} initialDistrict={activeDistrict} />

          {error && (
            <div className="rounded-2xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" /> {error}
            </div>
          )}

          {data && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
                <div className="flex justify-between mb-1.5">
                  <span className="text-xs font-semibold text-slate-500">Latest Water Level</span>
                  <DataLabelBadge label={data.latest_observation?.label || 'Unavailable'} />
                </div>
                <p className="text-2xl font-extrabold">{data.latest_observation?.water_level_mbgl ?? '—'} {data.latest_observation ? 'm bgl' : ''}</p>
                <p className="text-[11px] text-slate-500 mt-1">{data.latest_observation?.source || 'No observation'}</p>
              </div>
              <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
                <span className="text-xs font-semibold text-slate-500 block mb-1.5">Borewell Risk Warning</span>
                <p className="text-base font-extrabold">{data.borewell_risk}</p>
                <p className="text-[11px] text-slate-500 mt-1">Thresholds: &lt;8 m healthy · 8–15 m watch · ≥15 m high risk</p>
              </div>
              <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
                <div className="flex justify-between mb-1.5">
                  <span className="text-xs font-semibold text-slate-500">Aquifer & Geology</span>
                  <DataLabelBadge label={data.aquifer_info?.label || 'Unavailable'} />
                </div>
                <p className="text-[11px] text-slate-600 dark:text-[#A7BACB] leading-relaxed">{data.aquifer_info?.note}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
