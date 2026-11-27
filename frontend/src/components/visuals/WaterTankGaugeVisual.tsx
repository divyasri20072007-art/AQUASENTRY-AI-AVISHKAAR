import React from 'react';
import { Waves, ArrowDown, ArrowUp } from 'lucide-react';

export interface WaterTankGaugeVisualProps {
  fillPct?: number;
  capacityLiters?: number;
  availableLiters?: number;
  className?: string;
}

export const WaterTankGaugeVisual: React.FC<WaterTankGaugeVisualProps> = ({
  fillPct = 65,
  capacityLiters = 80000,
  availableLiters = 52000,
  className = '',
}) => {
  const clampedFill = Math.min(100, Math.max(5, fillPct));

  return (
    <div className={`relative flex flex-col items-center justify-center p-3 ${className}`}>
      {/* 3D-styled Overhead Tank Cylinder */}
      <div className="relative w-36 h-48 rounded-2xl border-2 border-slate-300 dark:border-cyan-800/80 bg-slate-100/80 dark:bg-[#091F35] shadow-xl overflow-hidden flex flex-col justify-end">
        {/* Top tank rim */}
        <div className="absolute top-0 inset-x-0 h-4 rounded-t-xl bg-slate-300 dark:bg-[#102B40] border-b border-slate-300 dark:border-cyan-700/60 flex items-center justify-center z-20">
          <div className="w-10 h-1.5 rounded-full bg-slate-400 dark:bg-cyan-900/60" />
        </div>

        {/* Measurement Scale Tick Marks on Left Edge */}
        <div className="absolute left-1.5 top-6 bottom-4 w-3 flex flex-col justify-between z-20 text-[8px] font-mono font-bold text-slate-400 dark:text-cyan-400/60 select-none pointer-events-none">
          <span>100%</span>
          <span>75%</span>
          <span>50%</span>
          <span>25%</span>
          <span>0%</span>
        </div>

        {/* Dynamic Water Volume Fill */}
        <div
          className="relative w-full bg-gradient-to-t from-sky-600 via-[#00C8E8] to-[#18D6C0] transition-all duration-1000 ease-out overflow-hidden shadow-[inset_0_4px_12px_rgba(0,0,0,0.2)]"
          style={{ height: `${clampedFill}%` }}
        >
          {/* Animated Sine-Wave Surface */}
          <div className="absolute -top-3 left-0 w-[200%] h-6 animate-wave-scroll opacity-80">
            <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="w-full h-full fill-[#18D6C0] text-teal-300">
              <path d="M0,0 C150,90 350,-40 500,50 C650,140 900,10 1200,40 L1200,120 L0,120 Z" />
            </svg>
          </div>

          {/* Subsurface Floating Bubbles */}
          <div className="absolute left-1/3 bottom-4 w-2 h-2 rounded-full bg-white/50 animate-bubble-rise-1" />
          <div className="absolute left-2/3 bottom-6 w-1.5 h-1.5 rounded-full bg-white/60 animate-bubble-rise-2" />
        </div>

        {/* Digital Overlay Stats Badge */}
        <div className="absolute inset-0 flex flex-col items-center justify-center z-20 pointer-events-none">
          <span className="text-2xl font-black text-slate-900 dark:text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]">
            {fillPct}%
          </span>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-800 dark:text-cyan-200 drop-shadow-xs">
            {(availableLiters / 1000).toFixed(1)}k / {(capacityLiters / 1000).toFixed(0)}k L
          </span>
        </div>

        {/* Tank Base Leg Supports */}
        <div className="absolute -bottom-1 left-2 w-3 h-2 bg-slate-400 dark:bg-slate-600 rounded-b-xs" />
        <div className="absolute -bottom-1 right-2 w-3 h-2 bg-slate-400 dark:bg-slate-600 rounded-b-xs" />
      </div>

      <div className="flex items-center gap-3 mt-2 text-[10px] font-bold text-slate-500 dark:text-[#A7BACB]">
        <span className="inline-flex items-center gap-1 text-emerald-500">
          <ArrowDown className="h-3 w-3" /> Supply Inflow
        </span>
        <span className="inline-flex items-center gap-1 text-[#00C8E8]">
          <ArrowUp className="h-3 w-3" /> Distribution
        </span>
      </div>
    </div>
  );
};
