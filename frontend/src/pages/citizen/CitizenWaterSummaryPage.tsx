import React, { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Droplets,
  Eye,
  Info,
  Volume2,
  Waves,
} from 'lucide-react';
import { useVillage } from '../../hooks/useVillageContext';
import { usePortal } from '../../hooks/usePortalContext';
import { useVoiceGuidance } from '../../hooks/useVoiceGuidance';
import { getT } from '../../i18n/translations';
import { portalApi } from '../../services/portalApi';
import { v3Api } from '../../services/v3Api';
import { DataLabelBadge } from '../../components/DataLabelBadge';
import { ModuleHeroBanner } from '../../components/ModuleHeroBanner';

function metersToFeet(m: number): number {
  return Math.round(m * 3.28084);
}

function shortMonthYear(iso: string, isTe: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(isTe ? 'te-IN' : 'en-IN', { month: 'short', year: '2-digit' });
}

function getGwStatus(depthM: number | null | undefined, isTe: boolean) {
  if (depthM == null) {
    return {
      level: 'unknown' as const,
      badge: isTe ? 'సమాచారం లేదు' : 'NO DATA YET',
      color: 'slate',
      summary: isTe
        ? 'ఈ ప్రాంతానికి భూగర్భ జల వివరాలు ఇంకా అందుబాటులో లేవు.'
        : 'Groundwater depth has not been recorded for this area yet.',
      tip: isTe ? 'స్థానిక బోరుబావి స్థాయిని గమనించండి.' : 'Check with your village water worker for local well levels.',
      fillPct: 0,
    };
  }
  const ft = metersToFeet(depthM);
  if (depthM < 8) {
    return {
      level: 'good' as const,
      badge: isTe ? 'మంచి స్థితి · నీరు దగ్గరలో ఉంది' : 'GOOD · WATER IS CLOSE',
      color: 'emerald',
      summary: isTe
        ? `భూగర్భ జలం సుమారు ${ft} అడుగుల (${depthM.toFixed(1)} మీ.) లోతులోనే ఉంది. బోరుబావులు మరియు చేతిపంపుల నుండి నీరు సులభంగా వస్తుంది.`
        : `Water is close to the ground — about ${ft} feet (${depthM.toFixed(1)} m) deep. Borewells and handpumps can draw water easily.`,
      tip: isTe
        ? 'నీరు బాగున్నప్పటికీ వృథా చేయకుండా పొదుపుగా వాడండి.'
        : 'Water is healthy right now. Avoid wasting it so it stays strong in summer.',
      fillPct: Math.max(60, Math.min(95, 100 - depthM * 5)),
    };
  }
  if (depthM < 15) {
    return {
      level: 'watch' as const,
      badge: isTe ? 'మధ్యస్థం · జాగ్రత్త అవసరం' : 'MEDIUM · BE CAREFUL',
      color: 'amber',
      summary: isTe
        ? `నీటి మట్టం సుమారు ${ft} అడుగుల (${depthM.toFixed(1)} మీ.) లోతుకు వెళ్లింది. నీరు కొంచెం లోతులో ఉంది.`
        : `Water has gone down to about ${ft} feet (${depthM.toFixed(1)} m) deep. Pumping takes more effort.`,
      tip: isTe
        ? 'డ్రిప్/స్ప్రింక్లర్ వాడండి మరియు వర్షపు నీటి రీఛార్జ్ గుంటలు శుభ్రం చేయండి.'
        : 'Use drip/sprinkler irrigation and save household water before summer peaks.',
      fillPct: Math.max(30, Math.min(60, 100 - depthM * 4.2)),
    };
  }
  return {
    level: 'low' as const,
    badge: isTe ? 'తక్కువ · నీరు చాలా లోతులో ఉంది' : 'LOW · WATER IS VERY DEEP',
    color: 'rose',
    summary: isTe
      ? `భూగర్భ జలం సుమారు ${ft} అడుగుల (${depthM.toFixed(1)} మీ.) లోతులో ఉంది. బోరుబావులు ఎండిపోయే ప్రమాదం ఎక్కువ.`
      : `Water is very deep — about ${ft} feet (${depthM.toFixed(1)} m) down. Borewells may run low or dry.`,
    tip: isTe
      ? 'కొత్త లోతైన బోర్లు వేయకముందు నిపుణుల సలహా తీసుకోండి. తాగునీటికి ప్రాధాన్యం ఇవ్వండి.'
      : 'Prioritize drinking water, cut heavy pumping, and check with officers before drilling deeper.',
    fillPct: Math.max(10, Math.min(30, 100 - depthM * 3)),
  };
}

function getWaterAvailStatus(
  fillPct: number | null,
  curTmc: number | null,
  capTmc: number | null,
  district: string,
  isTe: boolean
) {
  if (fillPct == null || capTmc == null || capTmc <= 0) {
    return {
      level: 'unknown' as const,
      badge: isTe ? 'సమాచారం లేదు' : 'NO DATA YET',
      color: 'slate',
      summary: isTe
        ? `${district} జిల్లాకు చెరువులు మరియు జలాశయాల నీటి నిల్వ వివరాలు అందుబాటులో లేవు.`
        : `Reservoir and village tank storage data is not yet available for ${district} district.`,
      comparison: '',
      tip: isTe
        ? 'స్థానిక గ్రామ చెరువు మరియు ట్యాంకుల నీటిని గమనించండి.'
        : 'Check local village tank levels directly with your Panchayat water worker.',
      fillPct: 0,
    };
  }
  const roundedCur = curTmc != null ? curTmc.toFixed(2) : '—';
  const roundedCap = capTmc.toFixed(2);
  if (fillPct < 30) {
    return {
      level: 'low' as const,
      badge: isTe ? 'తక్కువ నీటి నిల్వ · జాగ్రత్త' : 'LOW WATER STORAGE',
      color: 'rose',
      summary: isTe
        ? `${district} జిల్లాలోని జలాశయాలు మరియు చెరువులు కేవలం ${fillPct}% మాత్రమే నిండి ఉన్నాయి (${roundedCur} / ${roundedCap} TMC).`
        : `Reservoirs and tanks in ${district} are only ${fillPct}% full (${roundedCur} out of ${roundedCap} TMC).`,
      comparison: isTe
        ? 'సులభంగా చెబితే: 10 బకెట్లలో కేవలం 3 బకెట్లు మాత్రమే నీరు ఉన్నట్లు.'
        : `In simple words: out of 10 buckets of capacity, only about ${Math.max(1, Math.round(fillPct / 10))} bucket(s) have water.`,
      tip: isTe
        ? 'తాగునీటికి మొదటి ప్రాధాన్యం ఇవ్వండి మరియు నీటి వృథాను పూర్తిగా తగ్గించండి.'
        : 'Save water strictly for drinking and livestock; avoid flooding fields.',
      fillPct: Math.max(4, Math.min(100, fillPct)),
    };
  }
  if (fillPct < 60) {
    return {
      level: 'moderate' as const,
      badge: isTe ? 'మధ్యస్థ నీటి నిల్వ' : 'MEDIUM WATER AVAILABLE',
      color: 'amber',
      summary: isTe
        ? `${district} జిల్లాలోని జలాశయాలు మరియు చెరువులు ${fillPct}% నిండి ఉన్నాయి (${roundedCur} / ${roundedCap} TMC).`
        : `Reservoirs and tanks in ${district} are ${fillPct}% full (${roundedCur} out of ${roundedCap} TMC).`,
      comparison: isTe
        ? `సులభంగా చెబితే: 10 బకెట్లలో సుమారు ${Math.round(fillPct / 10)} బకెట్లు నీరు అందుబాటులో ఉంది.`
        : `In simple words: about ${Math.round(fillPct / 10)} out of 10 buckets are full right now.`,
      tip: isTe
        ? 'పంటలకు డ్రిప్ / స్ప్రింక్లర్ వాడితే ఈ నీరు వేసవిలో ఎక్కువ కాలం సరిపోతుంది.'
        : 'Use water carefully and prefer drip/sprinkler irrigation so storage lasts longer.',
      fillPct: Math.max(4, Math.min(100, fillPct)),
    };
  }
  return {
    level: 'good' as const,
    badge: isTe ? 'మంచి నీటి నిల్వ' : 'GOOD WATER AVAILABLE',
    color: 'emerald',
    summary: isTe
      ? `${district} జిల్లాలోని జలాశయాలు మరియు చెరువులు ${fillPct}% నిండి ఉన్నాయి (${roundedCur} / ${roundedCap} TMC).`
      : `Good storage! Reservoirs and tanks in ${district} are ${fillPct}% full (${roundedCur} out of ${roundedCap} TMC).`,
    comparison: isTe
      ? `సులభంగా చెబితే: 10 బకెట్లలో సుమారు ${Math.round(fillPct / 10)} బకెట్లు నీరు అందుబాటులో ఉంది.`
      : `In simple words: about ${Math.round(fillPct / 10)} out of 10 buckets are full right now.`,
    tip: isTe
      ? 'నీరు బాగున్నప్పటికీ వృథా చేయకుండా పొదుపుగా వాడండి.'
      : 'Storage is comfortable right now — keep saving water for dry months ahead.',
    fillPct: Math.max(4, Math.min(100, fillPct)),
  };
}

const BADGE_CLASSES: Record<string, string> = {
  emerald: 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border-emerald-500/40',
  amber: 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-500/40',
  rose: 'bg-rose-500/20 text-rose-800 dark:text-rose-200 border-rose-500/40',
  sky: 'bg-sky-500/20 text-sky-800 dark:text-sky-200 border-sky-500/40',
  slate: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-400/40',
};

export const CitizenWaterSummaryPage: React.FC = () => {
  const { selectedVillage, selectedVillageId } = useVillage();
  const { language } = usePortal();
  const { speakText } = useVoiceGuidance();
  const t = getT(language);
  const isTe = language === 'te';

  const [budget, setBudget] = useState<any>(null);
  const [gw, setGw] = useState<any>(null);
  const [waterFc, setWaterFc] = useState<any>(null);
  const [viewMode, setViewMode] = useState<'simple' | 'graphs'>('simple');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeDistrict = selectedVillage?.location?.district || 'Srikakulam';

  useEffect(() => {
    if (!selectedVillageId) return;
    setLoading(true);
    setError(null);
    Promise.all([
      portalApi.getAquaWaterBudget(selectedVillageId),
      portalApi.getAquaGroundSummary(selectedVillageId),
      v3Api.getWaterForecast(activeDistrict).catch(() => null),
    ])
      .then(([b, g, wf]) => {
        setBudget(b);
        setGw(g);
        setWaterFc(wf);
      })
      .catch((e: any) => setError(e?.message || 'Unable to load water & groundwater summary.'))
      .finally(() => setLoading(false));
  }, [selectedVillageId, activeDistrict]);

  const depthM: number | null = gw?.latest_observation?.water_level_mbgl ?? null;
  const base = waterFc?.baseline;
  const availPct: number | null = base?.combined_fill_pct ?? null;
  const resCurTmc = Number(base?.reservoir_storage_tmc || 0);
  const resCapTmc = Number(base?.reservoir_capacity_tmc || 0);
  const tankCurTmc = Number(base?.mi_tank_storage_tmc || 0);
  const tankCapTmc = Number(base?.mi_tank_capacity_tmc || 0);
  const totalCurTmc = base ? Number((resCurTmc + tankCurTmc).toFixed(2)) : null;
  const totalCapTmc = base ? Number((resCapTmc + tankCapTmc).toFixed(2)) : null;

  const gwInfo = getGwStatus(depthM, isTe);
  const waterInfo = getWaterAvailStatus(availPct, totalCurTmc, totalCapTmc, activeDistrict, isTe);

  const gwTimeline = (gw?.trend || []).map((pt: any) => ({
    ...pt,
    labelDate: shortMonthYear(pt.date, isTe),
    feet: pt.water_level_mbgl != null ? metersToFeet(pt.water_level_mbgl) : null,
  }));

  const projChartData = (waterFc?.projection_30d || []).map((pt: any) => ({
    dayLabel: `${isTe ? 'రోజు' : 'Day'} ${pt.day}`,
    projected_fill_pct: pt.projected_fill_pct,
  }));

  // Simple sentence comparison of first vs latest GW reading
  const firstGw = gw?.trend?.[0];
  const latestGw = gw?.trend?.[gw?.trend?.length - 1];
  let gwChangeText = '';
  if (firstGw && latestGw && firstGw.date !== latestGw.date) {
    const diffM = Number(latestGw.water_level_mbgl) - Number(firstGw.water_level_mbgl);
    const diffFt = Math.abs(metersToFeet(diffM));
    if (Math.abs(diffM) < 0.4) {
      gwChangeText = isTe
        ? `${shortMonthYear(firstGw.date, isTe)} తో పోలిస్తే నీటి మట్టం దాదాపు స్థిరంగా ఉంది.`
        : `Compared to ${shortMonthYear(firstGw.date, isTe)}, water level is about the same.`;
    } else if (diffM < 0) {
      gwChangeText = isTe
        ? `మంచి వార్త: ${shortMonthYear(firstGw.date, isTe)} నుండి నీటి మట్టం సుమారు ${diffFt} అడుగులు పైకి వచ్చింది.`
        : `Good news: water came up by about ${diffFt} feet since ${shortMonthYear(firstGw.date, isTe)}.`;
    } else {
      gwChangeText = isTe
        ? `గమనిక: ${shortMonthYear(firstGw.date, isTe)} నుండి నీటి మట్టం సుమారు ${diffFt} అడుగులు కిందికి తగ్గింది.`
        : `Heads up: water went down by about ${diffFt} feet since ${shortMonthYear(firstGw.date, isTe)}.`;
    }
  }

  return (
    <div className="space-y-6">
      <ModuleHeroBanner
        image="groundwater"
        eyebrow={t.citizenPortal}
        title={t.waterTitle}
        subtitle={
          isTe
            ? `${selectedVillage?.name || ''} · గ్రాఫులు చదవడం రాకపోయినా సులభంగా అర్థమయ్యేలా నీటి స్థితి.`
            : `${selectedVillage?.name || ''} · Plain-language water status first, with optional easy graphs whenever you want them.`
        }
      />

      {error && (
        <div className="rounded-2xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-64 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          <div className="h-64 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
        </div>
      ) : (
        <>
          {/* STEP 1: INSTANT 2-SECOND VISUAL STATUS (NO GRAPHS NEEDED!) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Underground Water Simple Card with Visual Well Tube */}
            <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-extrabold ${BADGE_CLASSES[gwInfo.color]}`}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> {gwInfo.badge}
                  </span>
                  <h3 className="text-lg font-extrabold flex items-center gap-2 pt-1">
                    <Droplets className="h-5 w-5 text-cyan-500" />
                    {isTe ? 'భూగర్భ జలం (బోరు / బావి నీరు)' : 'Underground Water (Borewells & Wells)'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => speakText(`${gwInfo.summary} ${gwInfo.tip}`, language)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-xs font-bold text-sky-800 dark:text-cyan-200 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" /> {isTe ? 'వినండి' : 'Listen'}
                </button>
              </div>

              <div className="flex items-center gap-5">
                {/* Visual Well Water Tube */}
                <div className="shrink-0 flex flex-col items-center gap-1" aria-hidden="true">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">
                    {isTe ? 'నేల' : 'Ground'}
                  </span>
                  <div className="relative w-14 h-36 rounded-2xl border-2 border-slate-400/60 dark:border-cyan-700/70 bg-slate-200/70 dark:bg-[#06182a] overflow-hidden shadow-inner">
                    {/* Water fill */}
                    <div
                      className={`absolute bottom-0 left-0 right-0 transition-all duration-700 ${
                        gwInfo.level === 'good'
                          ? 'bg-gradient-to-t from-sky-600 via-cyan-400 to-teal-300'
                          : gwInfo.level === 'watch'
                          ? 'bg-gradient-to-t from-amber-600 via-amber-400 to-yellow-300'
                          : gwInfo.level === 'low'
                          ? 'bg-gradient-to-t from-rose-700 via-rose-500 to-orange-300'
                          : 'bg-slate-400/40'
                      }`}
                      style={{ height: `${gwInfo.fillPct}%` }}
                    />
                    {/* Water surface line */}
                    {depthM != null && (
                      <div
                        className="absolute left-0 right-0 border-t-2 border-white/90"
                        style={{ bottom: `${gwInfo.fillPct}%` }}
                      />
                    )}
                  </div>
                  <span className="text-[10px] font-bold text-cyan-700 dark:text-cyan-300">
                    {depthM != null ? `~${metersToFeet(depthM)} ft` : '—'}
                  </span>
                </div>

                {/* Plain Explanation */}
                <div className="space-y-2.5 text-sm leading-relaxed flex-1">
                  {depthM != null && (
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-3xl font-extrabold text-sky-800 dark:text-cyan-300">
                        ~{metersToFeet(depthM)} {isTe ? 'అడుగులు' : 'feet'}
                      </span>
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        ({depthM.toFixed(1)} m {isTe ? 'లోతు' : 'deep'})
                      </span>
                    </div>
                  )}
                  <p className="text-xs sm:text-[13px] font-medium text-slate-800 dark:text-slate-100">
                    {gwInfo.summary}
                  </p>
                  {gwChangeText && (
                    <p className="text-xs font-semibold text-sky-700 dark:text-cyan-300">
                      {gwChangeText}
                    </p>
                  )}
                  <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-xs text-slate-700 dark:text-slate-200">
                    <strong>{isTe ? 'ఏం చేయాలి:' : 'What you should do:'}</strong> {gwInfo.tip}
                  </div>
                </div>
              </div>

              {gw?.latest_observation && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/60 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>
                    {gw.latest_observation.observation_date} · {gw.latest_observation.source}
                  </span>
                  <DataLabelBadge label={gw.latest_observation.label || 'Unavailable'} />
                </div>
              )}
            </div>

            {/* Water Available in Your Area Card (Replaces Rainfall) */}
            <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-extrabold ${BADGE_CLASSES[waterInfo.color]}`}>
                    <Waves className="h-3.5 w-3.5" /> {waterInfo.badge}
                  </span>
                  <h3 className="text-lg font-extrabold flex items-center gap-2 pt-1">
                    <Waves className="h-5 w-5 text-teal-500" />
                    {isTe ? 'మీ ప్రాంతంలో అందుబాటులో ఉన్న నీరు' : 'Water Available in Your Area'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => speakText(`${waterInfo.summary} ${waterInfo.comparison} ${waterInfo.tip}`, language)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/40 text-xs font-bold text-teal-800 dark:text-teal-200 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" /> {isTe ? 'వినండి' : 'Listen'}
                </button>
              </div>

              <div className="space-y-3">
                {availPct != null && (
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-3xl font-extrabold text-teal-700 dark:text-teal-300">
                      {availPct}%
                    </span>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {totalCurTmc != null && totalCapTmc != null
                        ? `(${totalCurTmc} / ${totalCapTmc} TMC ${isTe ? 'నిల్వ' : 'stored'})`
                        : ''}
                    </span>
                  </div>
                )}

                {/* Visual Storage Fill Meter */}
                <div className="space-y-1.5">
                  <div className="h-4 w-full rounded-full bg-slate-200/80 dark:bg-[#06182a] overflow-hidden border border-slate-300/70 dark:border-cyan-900/60">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        waterInfo.level === 'good'
                          ? 'bg-gradient-to-r from-cyan-400 to-emerald-500'
                          : waterInfo.level === 'moderate'
                          ? 'bg-gradient-to-r from-amber-400 to-yellow-400'
                          : 'bg-gradient-to-r from-rose-500 to-orange-400'
                      }`}
                      style={{ width: `${waterInfo.fillPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    <span>{isTe ? 'తక్కువ (0%)' : 'Empty (0%)'}</span>
                    <span>{isTe ? 'సగం (50%)' : 'Half (50%)'}</span>
                    <span>{isTe ? 'నిండుగా (100%)' : 'Full (100%)'}</span>
                  </div>
                </div>

                <p className="text-xs sm:text-[13px] font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                  {waterInfo.summary}
                </p>
                {waterInfo.comparison && (
                  <p className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                    {waterInfo.comparison}
                  </p>
                )}
                <div className="p-2.5 rounded-xl bg-teal-500/10 border border-teal-500/25 text-xs text-slate-700 dark:text-slate-200">
                  <strong>{isTe ? 'ఏం చేయాలి:' : 'What you should do:'}</strong> {waterInfo.tip}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/60 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  {isTe
                    ? `జలాశయాలు & చిన్న చెరువులు · ${activeDistrict} జిల్లా`
                    : `Reservoirs & Village Tanks · ${activeDistrict} District`}
                </span>
                <DataLabelBadge label={availPct != null ? 'Official estimate' : 'Unavailable'} />
              </div>
            </div>
          </div>

          {/* VIEW SWITCHER: Simple Words Timeline vs Detailed Easy Graphs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isTe
                ? 'గత నెలల మార్పులను సులభంగా చూడటానికి ఎంచుకోండి:'
                : 'Choose how you want to see past changes:'}
            </p>
            <div className="inline-flex p-1 rounded-2xl bg-white/85 dark:bg-[#0D253A] border border-slate-300/80 dark:border-cyan-900/60 text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode('simple')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl cursor-pointer transition-all ${
                  viewMode === 'simple'
                    ? 'bg-cyan-500 text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                {isTe ? 'సులభమైన వివరణ (గ్రాఫ్ లేకుండా)' : 'Simple View (No Graphs)'}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('graphs')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl cursor-pointer transition-all ${
                  viewMode === 'graphs'
                    ? 'bg-cyan-500 text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                {isTe ? 'గ్రాఫులు చూపించు' : 'Show Graphs'}
              </button>
            </div>
          </div>

          {/* MODE 1: SIMPLE TIMELINE IN WORDS (ZERO GRAPH READING REQUIRED) */}
          {viewMode === 'simple' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="glass-panel rounded-2xl p-5 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Droplets className="h-4 w-4 text-cyan-500" />
                  {isTe ? 'కాలక్రమేణా భూగర్భ జల మట్టం (సులభ పట్టిక)' : 'How Underground Water Changed (Simple Story)'}
                </h3>
                {gwTimeline.length > 0 ? (
                  <div className="space-y-2.5">
                    {gwTimeline.map((pt: any, idx: number) => {
                      const info = getGwStatus(pt.water_level_mbgl, isTe);
                      return (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-slate-50/90 dark:bg-[#081f33]/90 border border-slate-200 dark:border-cyan-900/50 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <p className="font-extrabold text-slate-900 dark:text-white">{pt.labelDate}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {pt.water_level_mbgl != null
                                ? `${isTe ? 'సుమారు' : 'About'} ${pt.feet} ${isTe ? 'అడుగుల లోతు' : 'feet deep'} (${pt.water_level_mbgl} m)`
                                : '—'}
                            </p>
                          </div>
                          <span className={`px-2.5 py-1 rounded-full border text-[10px] font-bold whitespace-nowrap ${BADGE_CLASSES[info.color]}`}>
                            {info.level === 'good'
                              ? isTe ? 'మంచి స్థితి' : 'Good'
                              : info.level === 'watch'
                              ? isTe ? 'జాగ్రత్త' : 'Medium'
                              : isTe ? 'లోతుగా ఉంది' : 'Deep / Low'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 py-6 text-center">{t.noGwData}</p>
                )}
              </div>

              <div className="glass-panel rounded-2xl p-5 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Waves className="h-4 w-4 text-teal-500" />
                  {isTe ? 'మీ ప్రాంతంలో నీటి వనరుల నిల్వ (సులభ వివరణ)' : 'Where Your Area Water Is Stored (Simple View)'}
                </h3>
                {totalCapTmc != null && totalCapTmc > 0 ? (
                  <div className="space-y-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-[#081f33]/90 border border-slate-200 dark:border-cyan-900/50 space-y-1.5">
                      <div className="flex justify-between font-bold">
                        <span>{isTe ? 'పెద్ద జలాశయాలు / డ్యామ్‌లు' : 'Big Dams & Reservoirs'}</span>
                        <span className="text-cyan-700 dark:text-cyan-300">
                          {resCapTmc > 0 ? `${Math.round((resCurTmc / resCapTmc) * 100)}%` : '—'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {resCapTmc > 0
                          ? `${resCurTmc.toFixed(2)} TMC ${isTe ? 'అందుబాటులో ఉంది (మొత్తం' : 'available out of'} ${resCapTmc.toFixed(2)} TMC${isTe ? ')' : ''}`
                          : isTe ? 'ఈ జిల్లాలో పెద్ద జలాశయ వివరాలు లేవు.' : 'No major reservoir recorded in this district.'}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-[#081f33]/90 border border-slate-200 dark:border-cyan-900/50 space-y-1.5">
                      <div className="flex justify-between font-bold">
                        <span>{isTe ? 'చిన్న గ్రామ చెరువులు (MI Tanks)' : 'Small Village Tanks (MI Tanks)'}</span>
                        <span className="text-teal-700 dark:text-teal-300">
                          {tankCapTmc > 0 ? `${Math.round((tankCurTmc / tankCapTmc) * 100)}%` : '—'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {tankCapTmc > 0
                          ? `${tankCurTmc.toFixed(2)} TMC ${isTe ? 'అందుబాటులో ఉంది (మొత్తం' : 'available out of'} ${tankCapTmc.toFixed(2)} TMC${isTe ? ')' : ''}`
                          : isTe ? 'ఈ జిల్లాలో చెరువుల నిల్వ వివరాలు లేవు.' : 'No MI tank storage recorded in this district.'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 py-8 text-center">
                    {isTe ? 'ఈ ప్రాంతానికి నీటి నిల్వ వివరాలు అందుబాటులో లేవు.' : 'No reservoir or tank storage data available for this district.'}
                  </p>
                )}
              </div>
            </div>
          ) : (
            /* MODE 2: FRIENDLY COLOR-CODED GRAPHS */
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="glass-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-sm">{t.gwTrendTitle}</h3>
                  <DataLabelBadge label={gw?.latest_observation?.label || 'Unavailable'} />
                </div>
                <p className="text-[11px] font-semibold text-sky-700 dark:text-cyan-300 flex items-center gap-1.5">
                  <Info className="h-3.5 w-3.5 shrink-0" />
                  {isTe
                    ? 'చదవడం ఎలా: గీత ఆకుపచ్చ భాగం లో ఉంటే నీరు దగ్గరలో ఉంది (మంచిది). కిందికి వెళ్తే నీరు లోతుకు పడిపోయిందని అర్థం.'
                    : 'How to read: Line in green band = water is close (good). Lower line = water dropped deeper.'}
                </p>
                {gwTimeline.length > 0 ? (
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={gwTimeline}>
                        <ReferenceArea y1={0} y2={8} fill="#10b981" fillOpacity={0.12} />
                        <ReferenceArea y1={8} y2={15} fill="#f59e0b" fillOpacity={0.12} />
                        <ReferenceArea y1={15} y2={30} fill="#ef4444" fillOpacity={0.12} />
                        <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                        <XAxis dataKey="labelDate" tick={{ fontSize: 11 }} />
                        <YAxis
                          reversed
                          domain={[0, (max: number) => Math.max(12, Math.ceil(max + 2))]}
                          tick={{ fontSize: 11 }}
                          tickFormatter={(v) => `${metersToFeet(v)} ft`}
                        />
                        <Tooltip
                          formatter={(value: any) => [
                            `~${metersToFeet(Number(value))} ft (${value} m deep)`,
                            isTe ? 'నీటి లోతు' : 'Water Depth',
                          ]}
                        />
                        <Line type="monotone" dataKey="water_level_mbgl" stroke="#00C8E8" strokeWidth={3} dot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 py-12 text-center">{t.noGwData}</p>
                )}
              </div>

              <div className="glass-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-sm">
                    {isTe ? 'రాబోయే 30 రోజుల్లో నీటి నిల్వ అంచనా (%)' : '30-Day Water Availability Outlook (%)'}
                  </h3>
                  <DataLabelBadge label={availPct != null ? 'Model estimate' : 'Unavailable'} />
                </div>
                <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300 flex items-center gap-1.5">
                  <Info className="h-3.5 w-3.5 shrink-0" />
                  {isTe
                    ? 'చదవడం ఎలా: ఆకుపచ్చ భాగం (>60%) మంచి నీటి నిల్వ, ఎరుపు భాగం (<30%) నీటి కొరత హెచ్చరిక.'
                    : 'How to read: Green zone (above 60%) = good storage. Red zone (below 30%) = water shortage alert.'}
                </p>
                {projChartData.length > 0 && availPct != null ? (
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={projChartData}>
                        <ReferenceArea y1={60} y2={100} fill="#10b981" fillOpacity={0.12} />
                        <ReferenceArea y1={30} y2={60} fill="#f59e0b" fillOpacity={0.12} />
                        <ReferenceArea y1={0} y2={30} fill="#ef4444" fillOpacity={0.12} />
                        <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                        <XAxis dataKey="dayLabel" tick={{ fontSize: 10 }} interval={5} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                        <Tooltip
                          formatter={(value: any) => [
                            `${value}% full`,
                            isTe ? 'అంచనా నీటి నిల్వ' : 'Estimated Storage',
                          ]}
                        />
                        <Line type="monotone" dataKey="projected_fill_pct" stroke="#14B8A6" strokeWidth={3} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 py-12 text-center">
                    {isTe ? 'ఈ జిల్లాకు నీటి నిల్వ గ్రాఫ్ అందుబాటులో లేదు.' : 'No reservoir or tank storage graph available for this district.'}
                  </p>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Local Water Tanks & Wells in Plain Liters */}
      <div className="glass-panel rounded-2xl p-5 overflow-x-auto space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-sm">{t.resourcesTitle}</h3>
          <span className="text-[11px] text-slate-500">
            {isTe ? '1,000 లీటర్లు = సుమారు 1 ఇంటి పైకప్పు ట్యాంక్' : '1,000 liters ≈ 1 standard home roof tank'}
          </span>
        </div>
        {budget?.resources?.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {budget.resources.map((r: any) => {
              const liters = r.capacity_kl ? Math.round(r.capacity_kl * 1000) : null;
              return (
                <div
                  key={r.id}
                  className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-[#081f33]/85 border border-slate-200 dark:border-cyan-900/50 space-y-1 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-slate-900 dark:text-white">{r.name}</p>
                    <DataLabelBadge label={r.capacity_kl ? 'Official estimate' : 'Unavailable'} />
                  </div>
                  <p className="text-[11px] text-slate-500 capitalize">{String(r.type).replace(/_/g, ' ')}</p>
                  <p className="font-semibold text-cyan-700 dark:text-cyan-300 pt-1">
                    {liters != null
                      ? `${liters.toLocaleString('en-IN')} ${isTe ? 'లీటర్లు' : 'liters'} (~${Math.max(1, Math.round(liters / 1000))} ${isTe ? 'ఇంటి ట్యాంకులు' : 'home tanks'})`
                      : isTe ? 'నిల్వ వివరాలు అందుబాటులో లేవు' : 'Capacity not recorded yet'}
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500">{t.noResources}</p>
        )}
      </div>
    </div>
  );
};
