import React from 'react';
import { Droplets, Layers } from 'lucide-react';

export interface GroundwaterAquiferVisualProps {
  waterLevelMbgl?: number;
  trend?: string;
  className?: string;
}

export const GroundwaterAquiferVisual: React.FC<GroundwaterAquiferVisualProps> = ({
  waterLevelMbgl = 6.4,
  trend = 'Stable',
  className = '',
}) => {
  // Normalize visual water table depth percentage between 25% and 75%
  const clampedDepthPct = Math.min(75, Math.max(25, 20 + waterLevelMbgl * 4));

  return (
    <div
      className={`relative w-full rounded-2xl overflow-hidden border border-slate-200/80 dark:border-cyan-900/40 bg-slate-100/90 dark:bg-[#071827] p-4 ${className}`}
    >
      <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-[#F1F7FC] mb-2 border-b border-slate-200 dark:border-slate-800 pb-1.5">
        <span className="flex items-center gap-1.5 text-teal-600 dark:text-[#18D6C0]">
          <Layers className="h-4 w-4 text-[#00C8E8]" /> Subterranean Aquifer Strata
        </span>
        <span className="text-[11px] font-extrabold text-[#00C8E8] px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-400/20">
          Water Table: {waterLevelMbgl} m bgl
        </span>
      </div>

      {/* Cross-section Strata Canvas */}
      <div className="relative h-44 w-full rounded-xl overflow-hidden border border-slate-300/80 dark:border-cyan-900/60 bg-gradient-to-b from-[#bfa482]/20 via-[#8a7258]/30 to-[#071827]">
        {/* Layer 1: Surface Soil & Vegetation */}
        <div className="absolute top-0 inset-x-0 h-4 bg-gradient-to-b from-emerald-600/30 to-[#8a7258]/40 border-b border-emerald-500/30 flex items-center px-2">
          <span className="text-[9px] font-bold text-emerald-800 dark:text-emerald-300">Ground Surface (0.0 m)</span>
        </div>

        {/* Borewell / Open-Well Shaft Pipe */}
        <div className="absolute left-1/4 top-0 w-4 h-full bg-slate-300/80 dark:bg-slate-700/80 border-x border-slate-400 dark:border-cyan-800/80 flex flex-col items-center z-10 shadow-md">
          <div className="w-full h-2 bg-slate-400 dark:bg-cyan-600 rounded-t-xs" />
          <div className="flex-1 w-[2px] bg-slate-400/60 dark:bg-cyan-400/40" />
          {/* Well measurement probe indicator */}
          <div
            className="absolute w-3 h-3 rounded-full bg-[#00C8E8] shadow-[0_0_10px_#00C8E8] animate-pulse"
            style={{ top: `${clampedDepthPct}%` }}
          />
        </div>

        {/* Layer 2: Vadose Unsaturated Strata */}
        <div
          className="absolute inset-x-0 top-4 bg-gradient-to-b from-[#8a7258]/20 to-[#614e3b]/30"
          style={{ height: `${clampedDepthPct - 10}%` }}
        >
          <div className="p-2 text-[9px] font-medium text-slate-500 dark:text-slate-400">
            Unsaturated Vadose Zone (Porous Alluvium)
          </div>
        </div>

        {/* Dynamic Water Table Boundary Line */}
        <div
          className="absolute inset-x-0 h-[2px] bg-[#00C8E8] shadow-[0_0_12px_#00C8E8] z-10 flex items-center justify-end px-3 transition-all duration-700"
          style={{ top: `${clampedDepthPct}%` }}
        >
          <span className="text-[9px] font-extrabold bg-[#00C8E8] text-[#071827] px-1.5 py-0.2 rounded-xs shadow-xs -translate-y-3">
            ▼ Water Table ({waterLevelMbgl} m)
          </span>
        </div>

        {/* Layer 3: Saturated Confined Aquifer with Flowing Currents */}
        <div
          className="absolute inset-x-0 bottom-0 bg-gradient-to-b from-cyan-600/35 via-blue-700/40 to-[#071827]/90 backdrop-blur-[1px] overflow-hidden"
          style={{ top: `${clampedDepthPct}%` }}
        >
          {/* Animated flowing groundwater particles */}
          <div className="absolute inset-0 flex items-center w-[200%] animate-aquifer-flow opacity-60">
            <svg className="w-full h-full text-cyan-400/30 dark:text-[#00C8E8]/20" fill="currentColor">
              <pattern id="aquiferWave" x="0" y="0" width="80" height="20" patternUnits="userSpaceOnUse">
                <path d="M0 10 Q20 5 40 10 T80 10" stroke="currentColor" strokeWidth="2" fill="none" />
              </pattern>
              <rect x="0" y="0" width="100%" height="100%" fill="url(#aquiferWave)" />
            </svg>
          </div>

          {/* Rising subterranean bubbles */}
          <div className="absolute left-1/3 bottom-2 w-2 h-2 rounded-full bg-cyan-300/60 animate-bubble-rise-1" />
          <div className="absolute left-2/3 bottom-4 w-1.5 h-1.5 rounded-full bg-teal-300/70 animate-bubble-rise-2" />
          <div className="absolute left-1/2 bottom-1 w-2.5 h-2.5 rounded-full bg-sky-200/50 animate-bubble-rise-1" style={{ animationDelay: '1.8s' }} />

          <div className="absolute bottom-2 right-3 text-[10px] font-bold text-cyan-300/80 drop-shadow-xs">
            Deep Sandstone &amp; Fissured Aquifer
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#A7BACB] pt-2">
        <span>Current Aquifer Trend: <strong>{trend}</strong></span>
        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Subsurface Flow: Active</span>
      </div>
    </div>
  );
};
