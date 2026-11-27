import React from 'react';
import { Compass, Waves } from 'lucide-react';

export interface WellRippleVisualProps {
  depthMbgl?: number;
  condition?: string;
  className?: string;
}

export const WellRippleVisual: React.FC<WellRippleVisualProps> = ({
  depthMbgl = 5.8,
  condition = 'Moderate Water Surface',
  className = '',
}) => {
  return (
    <div className={`relative flex flex-col items-center justify-center p-4 ${className}`}>
      {/* Stone Well Rim Outer Circle */}
      <div className="relative w-44 h-44 rounded-full border-4 border-slate-400 dark:border-slate-700 bg-slate-200 dark:bg-[#071827] shadow-2xl flex items-center justify-center p-2 group cursor-pointer">
        {/* Inner Stone Lip Ring */}
        <div className="relative w-full h-full rounded-full border-2 border-slate-300 dark:border-cyan-900/60 bg-gradient-to-b from-sky-900 via-[#071827] to-[#040e17] overflow-hidden flex items-center justify-center shadow-inner">
          {/* Concentric Animated Expanding Water Ripples */}
          <div className="absolute w-20 h-20 rounded-full border border-cyan-400/80 animate-well-ripple-1 pointer-events-none" />
          <div className="absolute w-28 h-28 rounded-full border border-[#00C8E8]/60 animate-well-ripple-2 pointer-events-none" />
          <div className="absolute w-36 h-36 rounded-full border border-teal-300/40 animate-well-ripple-1 pointer-events-none" style={{ animationDelay: '2.1s' }} />

          {/* Water Sun Reflection Shimmer */}
          <div className="absolute top-4 left-6 w-8 h-4 rounded-full bg-cyan-200/20 blur-xs rotate-[-25deg] pointer-events-none" />

          {/* Depth HUD Center Badge */}
          <div className="relative z-10 flex flex-col items-center justify-center text-center p-1">
            <Waves className="h-5 w-5 text-[#00C8E8] animate-pulse" />
            <span className="text-base font-black text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
              {depthMbgl} m
            </span>
            <span className="text-[9px] font-extrabold uppercase text-cyan-200 tracking-wider">
              Water Level
            </span>
          </div>
        </div>

        {/* Measuring Tape Indicator */}
        <div className="absolute -top-2 right-6 px-2 py-0.5 rounded-md bg-[#00C8E8] text-[#071827] text-[9px] font-extrabold shadow-sm animate-badge-bob">
          Tape Calibrated
        </div>
      </div>

      <p className="text-[11px] font-semibold text-slate-500 dark:text-[#A7BACB] mt-2 text-center">
        {condition}
      </p>
    </div>
  );
};
