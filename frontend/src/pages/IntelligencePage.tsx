import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  CloudRain,
  Info,
  Radar,
  Sparkles,
  Waves,
  Wrench,
} from 'lucide-react';
import { api } from '../services/api';
import { useVillage } from '../hooks/useVillageContext';
import { RiskBadge } from '../components/RiskBadge';
import { WATER_IMAGES } from '../constants/waterImages';
import { FloatingCard } from '../components/animations/FloatingCard';
import { FloatingText } from '../components/animations/FloatingText';
import { GlowButton } from '../components/animations/GlowButton';
import { ConfluenceFlowVisual } from '../components/visuals/ConfluenceFlowVisual';

export const IntelligencePage: React.FC = () => {
  const { selectedVillageId } = useVillage();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedVillageId) return;
    setLoading(true);
    setError(null);
    api
      .getExplain(selectedVillageId)
      .then(setData)
      .catch((err: any) => setError(err.message || 'Failed to synthesize intelligence'))
      .finally(() => setLoading(false));
  }, [selectedVillageId]);

  if (!selectedVillageId) {
    return (
      <FloatingCard variant="float-1" className="p-10 text-center text-slate-500 dark:text-[#A7BACB] space-y-3">
        <Waves className="h-10 w-10 text-[#00C8E8] mx-auto animate-float-text" />
        <p className="font-bold text-base text-slate-800 dark:text-[#F1F7FC]">No Village Selected</p>
        <p className="text-xs">Please select or register a village from the global selector in the top bar to synthesize water intelligence.</p>
      </FloatingCard>
    );
  }

  if (loading && !data) {
    return (
      <FloatingCard variant="float-1" className="p-10 text-center text-slate-500 dark:text-[#A7BACB]">
        Synthesizing Unified Water Intelligence...
      </FloatingCard>
    );
  }

  const vision = data?.vision_summary;
  const pred = data?.prediction_summary;
  const locate = data?.locate_summary;
  const unified = data?.unified_view;

  return (
    <div className="space-y-6 pb-12">
      {/* Floating Header Banner with Real Reservoir Water Confluence Imagery */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-cyan-900/40 p-6 sm:p-8 shadow-2xl transition-all duration-300 hover:border-cyan-400/50">
        <div className="absolute inset-0 z-0">
          <img
            src={WATER_IMAGES.reservoirCheckDam}
            alt="Confluence of water intelligence streams"
            className="w-full h-full object-cover object-center filter saturate-110 animate-image-float"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900/95 via-slate-900/85 to-[#071827]/80 dark:from-[#071827]/98 dark:via-[#091F35]/92 dark:to-[#071827]/85 backdrop-blur-[2px]" />
        </div>

        <div className="relative z-10 max-w-3xl space-y-2 text-white">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-bold border border-indigo-400/30 animate-badge-bob">
            <Sparkles className="h-3.5 w-3.5 text-[#00C8E8]" />
            <span>AQUAEXPLAIN · UNIFIED WATER INTELLIGENCE</span>
          </div>
          <FloatingText as="h2" gradient="cyan-teal" className="text-2xl sm:text-3xl font-extrabold">
            Unified Water Intelligence
          </FloatingText>
          <p className="text-xs sm:text-sm text-slate-300 dark:text-[#A7BACB] leading-relaxed">
            Combines local visual surface observations (AquaVision) and village-wide hydro-meteorological predictions
            (AquaPredict) when both exist. Keeps both modes 100% independently usable without merging unrelated
            measurements into a misleading score.
          </p>
        </div>
      </div>

      {/* Mode Status Indicator Banner (Float 1) */}
      <FloatingCard variant="float-1" tilt={true} className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 animate-float-text">
            <Waves className="h-5 w-5 text-[#00C8E8]" />
          </div>
          <div>
            <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-[#F1F7FC]">
              Synthesis Mode:{' '}
              <span className="text-[#00C8E8] font-extrabold tracking-wide uppercase animate-float-text">
                {loading
                  ? 'Analyzing...'
                  : data?.mode_status
                  ? data.mode_status.replace(/_/g, ' ')
                  : 'No Analysis Recorded'}
              </span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-[#A7BACB]">{data?.independence_notice}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/vision">
            <GlowButton variant="secondary" size="sm">
              {vision ? 'Update Photo' : '+ Add Photo (Optional)'}
            </GlowButton>
          </Link>
          <Link to="/locate">
            <GlowButton variant="secondary" size="sm" icon={<Radar className="h-3.5 w-3.5 text-[#00C8E8]" />}>
              {locate ? 'GWP Map' : 'AquaLocate'}
            </GlowButton>
          </Link>
          <Link to="/predict">
            <GlowButton variant="primary" size="sm" icon={<ArrowRight className="h-3.5 w-3.5" />}>
              {pred ? 'Recalculate Predict' : 'Run Predict'}
            </GlowButton>
          </Link>
        </div>
      </FloatingCard>

      {/* Animated Dual-Stream Convergence Flow Visual */}
      <ConfluenceFlowVisual
        hasVision={!!vision}
        hasPredict={!!pred}
        visionStatus={vision ? `${vision.resource_type.replace('_', ' ')} (${vision.visible_water_condition})` : 'Awaiting Photo'}
        predictStatus={pred ? `${pred.risk_category} (${pred.forecast_days}d)` : 'Awaiting Calculation'}
        corroboration={unified?.cross_corroboration || 'STANDALONE'}
      />

      {/* Synthesis Matrix & Corroboration */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Stream 1: AquaVision State (Float 2) */}
        <FloatingCard variant="float-2" tilt={true} className="lg:col-span-4 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <Camera className="h-4 w-4 text-[#00C8E8]" /> Stream 1: Physical Surface Visual State
            </h3>
            {vision ? (
              <RiskBadge category={vision.visible_water_condition} size="md" />
            ) : (
              <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400">
                No Photo
              </span>
            )}
          </div>

          {vision ? (
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40 space-y-1">
                <p className="text-slate-500 dark:text-[#A7BACB]">Target Resource:</p>
                <p className="font-bold text-slate-900 dark:text-[#F1F7FC] capitalize">
                  {vision.resource_type.replace('_', ' ')} · {vision.resource_label || 'Unlabeled'}
                </p>
                <p className="text-slate-500 dark:text-[#A7BACB] pt-1">
                  Observed: {vision.observation_date} · Confidence: {vision.measurement_confidence}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-slate-700 dark:text-[#A7BACB] leading-relaxed">
                {vision.explanation}
              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-[#A7BACB] border border-dashed border-slate-300 dark:border-cyan-900/40 rounded-2xl space-y-2">
              <p>No visual photograph uploaded yet for this village.</p>
              <Link to="/vision" className="text-sky-600 dark:text-[#00C8E8] font-bold hover:underline inline-block">
                Upload Well / Tank Photo →
              </Link>
            </div>
          )}
        </FloatingCard>

        {/* Stream 2: AquaPredict State (Float 3) */}
        <FloatingCard variant="float-3" tilt={true} className="lg:col-span-4 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <CloudRain className="h-4 w-4 text-[#18D6C0]" /> Stream 2: Hydro-Meteorological State
            </h3>
            {pred ? (
              <RiskBadge category={pred.risk_category} size="md" />
            ) : (
              <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400">
                Not Run
              </span>
            )}
          </div>

          {pred ? (
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40 space-y-1">
                <p className="text-slate-500 dark:text-[#A7BACB]">Forecast Horizon &amp; Deficit:</p>
                <p className="font-bold text-slate-900 dark:text-[#F1F7FC]">
                  {pred.forecast_days}-day horizon · Stress Score: {pred.heuristic_risk_score}/100
                </p>
                <p className="text-slate-500 dark:text-[#A7BACB] pt-1">
                  Buffer Remaining: {pred.storage_days_remaining !== null ? `${pred.storage_days_remaining} days` : 'Adequate'} ·{' '}
                  Confidence: {pred.data_confidence}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-teal-500/10 border border-teal-500/20 text-slate-700 dark:text-[#A7BACB] leading-relaxed">
                {pred.summary_text}
              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-[#A7BACB] border border-dashed border-slate-300 dark:border-cyan-900/40 rounded-2xl space-y-2">
              <p>No prediction computed yet for this village.</p>
              <Link to="/predict" className="text-sky-600 dark:text-[#00C8E8] font-bold hover:underline inline-block">
                Run AquaPredict Forecast →
              </Link>
            </div>
          )}
        </FloatingCard>

        {/* Stream 3: AquaLocate State (Float 1) */}
        <FloatingCard variant="float-1" tilt={true} className="lg:col-span-4 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <Radar className="h-4 w-4 text-[#00C8E8]" /> Stream 3: Hydro-Geological GWP
            </h3>
            {locate ? (
              <RiskBadge category={locate?.dominant_category || locate?.overall_potential_category || 'MODERATE'} size="md" />
            ) : (
              <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400">
                Not Run
              </span>
            )}
          </div>

          {locate ? (
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40 space-y-1">
                <p className="text-slate-500 dark:text-[#A7BACB]">AHP Potential &amp; High-Yield Zone:</p>
                <p className="font-bold text-slate-900 dark:text-[#F1F7FC]">
                  GWP Index: {locate.average_score ?? locate.mean_potential_score ?? 60}/100 · High Area: {locate.high_potential_area_pct ?? 0}%
                </p>
                <p className="text-slate-500 dark:text-[#A7BACB] pt-1">
                  Primary Aquifer: {locate.primary_groundwater_zone || locate.geological_formation || 'Alluvial Formation'} · {locate.verified_wells_count ?? 0} Field Wells
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-slate-700 dark:text-[#A7BACB] leading-relaxed">
                {locate.scientific_summary || 'Multi-criteria groundwater potential analysis completed.'}
              </div>

              <div className="pt-1">
                <Link to="/locate" className="text-sky-600 dark:text-[#00C8E8] font-bold hover:underline inline-flex items-center gap-1">
                  View 2D Potential Heatmap &amp; Well Pins →
                </Link>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-[#A7BACB] border border-dashed border-slate-300 dark:border-cyan-900/40 rounded-2xl space-y-2">
              <p>No geological potential analysis calculated for this village area yet.</p>
              <Link to="/locate" className="text-sky-600 dark:text-[#00C8E8] font-bold hover:underline inline-block">
                Launch AquaLocate Analysis →
              </Link>
            </div>
          )}
        </FloatingCard>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-300 dark:border-rose-900/60 bg-rose-50/90 dark:bg-rose-950/40 p-4 text-xs sm:text-sm text-rose-800 dark:text-rose-200 flex items-center gap-2.5 animate-bounce">
          <Info className="h-4 w-4 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Synthesis Verdict Card (Float 4) */}
      {unified && (
        <FloatingCard variant="float-4" tilt={true} className="p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-cyan-900/40 pb-4">
            <div>
              <FloatingText as="h3" gradient="cyan-teal" className="text-lg font-bold">
                Synthesis Verdict: {unified.cross_corroboration}
              </FloatingText>
              <p className="text-xs text-slate-500 dark:text-[#A7BACB]">
                Synthesized at {unified?.synthesized_at ? new Date(unified.synthesized_at).toLocaleString() : new Date().toLocaleString()}
              </p>
            </div>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full ${
                unified.cross_corroboration === 'CORROBORATING'
                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 border border-amber-400'
                  : unified.cross_corroboration === 'DIVERGENT'
                  ? 'bg-cyan-100 text-cyan-900 dark:bg-cyan-950 dark:text-cyan-200 border border-cyan-400'
                  : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200 border border-emerald-400'
              }`}
            >
              {unified.cross_corroboration}
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-700 dark:text-[#F1F7FC] leading-relaxed">
            {unified.unified_narrative}
          </p>

          {unified.divergence_explanation && (
            <div className="p-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-xs text-slate-800 dark:text-cyan-200 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <Info className="h-4 w-4 text-[#00C8E8]" /> Why Visual and Weather Balance Differ:
              </p>
              <p className="leading-relaxed">{unified.divergence_explanation}</p>
            </div>
          )}

          {locate && (
            <div className="p-4 rounded-2xl bg-cyan-950/40 border border-cyan-500/30 text-xs text-slate-800 dark:text-cyan-100 flex items-start gap-3">
              <Radar className="h-5 w-5 text-[#00C8E8] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-slate-900 dark:text-[#F1F7FC]">
                  Underground Hydrogeology Context (AquaLocate):
                </p>
                <p className="leading-relaxed text-slate-600 dark:text-[#A7BACB]">
                  Surveyed groundwater potential zone is predominantly <span className="font-bold text-[#00C8E8]">{String(locate?.dominant_category || locate?.overall_potential_category || 'MODERATE').replace(/_/g, ' ')}</span> with an average GWP score of <span className="font-bold text-[#18D6C0]">{locate?.average_score ?? locate?.mean_potential_score ?? 60}/100</span> ({locate?.high_potential_area_pct ?? 0}% high-potential terrain, {locate?.verified_wells_count ?? 0} verified field records).
                </p>
              </div>
            </div>
          )}

          {unified.actionable_insights?.length > 0 && (
            <div className="space-y-2 pt-2">
              <p className="text-xs font-bold text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#18D6C0]" /> Actionable Intelligence for Srikakulam Panchayat:
              </p>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-[#A7BACB]">
                {unified.actionable_insights.map((act: string, idx: number) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#00C8E8] font-bold">•</span>
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-3 border-t border-slate-200/80 dark:border-cyan-900/40 flex justify-end">
            <Link to="/actions">
              <GlowButton variant="primary" size="md" icon={<Wrench className="h-4 w-4" />}>
                Proceed to AquaAction Preventive Planner
              </GlowButton>
            </Link>
          </div>
        </FloatingCard>
      )}
    </div>
  );
};
