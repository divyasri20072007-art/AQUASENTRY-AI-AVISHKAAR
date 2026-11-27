import React from 'react';
import { Camera, CloudRain, Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';
import { useTheme } from '../../hooks/useThemeContext';

interface ConfluenceFlowVisualProps {
  hasVision?: boolean;
  hasPredict?: boolean;
  visionStatus?: string;
  predictStatus?: string;
  corroboration?: 'CORROBORATING' | 'DIVERGENT' | 'SINGLE_MODE' | string;
  className?: string;
}

export const ConfluenceFlowVisual: React.FC<ConfluenceFlowVisualProps> = ({
  hasVision = true,
  hasPredict = true,
  visionStatus = 'Active Observation',
  predictStatus = 'Active Forecast',
  corroboration = 'CORROBORATING',
  className = '',
}) => {
  const { isDark } = useTheme();

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-cyan-500/30 bg-gradient-to-b ${
        isDark ? 'from-[#071827] via-[#091F35] to-[#102B40]' : 'from-sky-50 via-cyan-50 to-white'
      } p-6 sm:p-8 shadow-2xl ${className}`}
    >
      {/* Background ambient water glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-[#00C8E8]">
            <Sparkles className="h-4 w-4 animate-spin-slow" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F1F7FC] tracking-tight">
              Dual-Stream Autonomous Synthesis Pipeline
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-[#A7BACB]">
              Independent validation: Vision &amp; Hydro-Meteorology converge without artificial data blending
            </p>
          </div>
        </div>
        <span
          className={`text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider ${
            corroboration === 'CORROBORATING'
              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-400/40'
              : corroboration === 'DIVERGENT'
              ? 'bg-cyan-500/20 text-[#00C8E8] border border-cyan-400/40'
              : 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/40'
          }`}
        >
          {corroboration} MODE
        </span>
      </div>

      {/* SVG Flow Architecture */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Stream 1: AquaVision Node */}
        <div className="md:col-span-4 p-4 rounded-2xl bg-white/60 dark:bg-[#071827]/80 border border-cyan-500/30 shadow-lg relative overflow-hidden transition-all duration-300 hover:border-cyan-400 hover:-translate-y-1 group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/10 rounded-full blur-xl pointer-events-none" />
          <div className="flex items-center gap-3 mb-2">
            <div className="h-9 w-9 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-[#00C8E8]">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold text-[#00C8E8] tracking-wider block">STREAM 01</span>
              <h5 className="text-xs font-bold text-slate-900 dark:text-[#F1F7FC]">AquaVision CV</h5>
            </div>
            <span
              className={`ml-auto h-2.5 w-2.5 rounded-full ${
                hasVision ? 'bg-cyan-400 animate-ping' : 'bg-slate-400'
              }`}
            />
          </div>
          <p className="text-[11px] text-slate-600 dark:text-[#A7BACB] leading-relaxed">
            Local water surface photographs analysed via Hough transform &amp; color-texture segmentation.
          </p>
          <div className="mt-3 flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-[#A7BACB] pt-2 border-t border-slate-200/50 dark:border-cyan-900/30">
            <span>Status: {visionStatus}</span>
            <span className="text-[#00C8E8]">CV Geometry</span>
          </div>
        </div>

        {/* Central Convergence Hub (Nexus) */}
        <div className="md:col-span-4 flex flex-col items-center justify-center py-4 relative">
          {/* Animated Connecting SVG Currents */}
          <div className="w-full h-16 relative flex items-center justify-center">
            <svg className="w-full h-full" viewBox="0 0 200 60" preserveAspectRatio="none">
              <defs>
                <linearGradient id="streamGrad1" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#00C8E8" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#18D6C0" stopOpacity="0.8" />
                </linearGradient>
              </defs>
              {/* Converging river currents */}
              <path
                d="M 10 30 C 50 30, 70 15, 100 30 C 130 45, 150 30, 190 30"
                fill="none"
                stroke="url(#streamGrad1)"
                strokeWidth="3"
                strokeDasharray="6 4"
                className="animate-pulse"
              />
              <circle cx="100" cy="30" r="14" fill={isDark ? '#091F35' : '#ffffff'} stroke="#00C8E8" strokeWidth="2.5" />
              <circle cx="100" cy="30" r="22" fill="none" stroke="#18D6C0" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.6" className="animate-spin-slow" />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <Sparkles className="h-4 w-4 text-[#00C8E8] animate-badge-bob" />
            </div>
          </div>

          <div className="text-center mt-2">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#18D6C0] block">
              AquaExplain Nexus
            </span>
            <p className="text-[11px] font-bold text-slate-900 dark:text-[#F1F7FC]">Cross-Corroboration Engine</p>
          </div>
        </div>

        {/* Stream 2: AquaPredict Node */}
        <div className="md:col-span-4 p-4 rounded-2xl bg-white/60 dark:bg-[#071827]/80 border border-teal-500/30 shadow-lg relative overflow-hidden transition-all duration-300 hover:border-teal-400 hover:-translate-y-1 group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-teal-500/10 rounded-full blur-xl pointer-events-none" />
          <div className="flex items-center gap-3 mb-2">
            <div className="h-9 w-9 rounded-xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-[#18D6C0]">
              <CloudRain className="h-4 w-4" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold text-[#18D6C0] tracking-wider block">STREAM 02</span>
              <h5 className="text-xs font-bold text-slate-900 dark:text-[#F1F7FC]">AquaPredict Hydro</h5>
            </div>
            <span
              className={`ml-auto h-2.5 w-2.5 rounded-full ${
                hasPredict ? 'bg-[#18D6C0] animate-ping' : 'bg-slate-400'
              }`}
            />
          </div>
          <p className="text-[11px] text-slate-600 dark:text-[#A7BACB] leading-relaxed">
            16-day Open-Meteo precipitation, CGWB aquifer levels (m bgl) &amp; village demand models.
          </p>
          <div className="mt-3 flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-[#A7BACB] pt-2 border-t border-slate-200/50 dark:border-cyan-900/30">
            <span>Status: {predictStatus}</span>
            <span className="text-[#18D6C0]">Physics &amp; Balance</span>
          </div>
        </div>
      </div>

      {/* Bottom Pipeline Output Bar */}
      <div className="relative z-10 mt-6 pt-4 border-t border-slate-200/60 dark:border-cyan-900/40 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-700 dark:text-[#F1F7FC]">
          <CheckCircle2 className="h-4 w-4 text-[#18D6C0]" />
          <span className="font-semibold">
            Synthesized Outcome: Verifiable Local Field &amp; Meteorological Intelligence
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-bold text-[#00C8E8]">
          <span>Outputs to AquaAction Optimization</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </div>
      </div>
    </div>
  );
};
