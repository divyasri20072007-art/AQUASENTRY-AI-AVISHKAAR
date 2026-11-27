import React from 'react';
import { ArrowDown, CheckCircle2, Shield, Wrench } from 'lucide-react';

export interface ConservationVisualProps {
  category?: string;
  className?: string;
}

export const ConservationVisual: React.FC<ConservationVisualProps> = ({
  category = 'Recharge Pits & Leak Management',
  className = '',
}) => {
  return (
    <div
      className={`relative rounded-3xl overflow-hidden border border-slate-200/80 dark:border-cyan-900/40 bg-gradient-to-br from-slate-100/90 to-slate-200/80 dark:from-[#091F35] dark:to-[#071827] p-5 shadow-lg ${className}`}
    >
      <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-[#F1F7FC] mb-3">
        <span className="flex items-center gap-1.5 text-emerald-600 dark:text-[#18D6C0]">
          <Wrench className="h-4 w-4 text-[#00C8E8]" /> {category}
        </span>
        <span className="text-[10px] font-extrabold text-emerald-500 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20">
          ROI Ranked
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {/* Recharge Pit Diagram */}
        <div className="relative rounded-2xl border border-slate-200 dark:border-cyan-900/60 bg-white/70 dark:bg-[#102B40]/70 p-3 space-y-2 overflow-hidden group">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-800 dark:text-[#F1F7FC]">
            <span>Recharge Pit</span>
            <span className="text-[#00C8E8] text-[9px]">Percolation</span>
          </div>

          <div className="relative h-20 w-full rounded-xl bg-gradient-to-b from-[#8a7258]/30 to-[#071827] overflow-hidden flex flex-col justify-end p-1.5 border border-slate-300 dark:border-cyan-950">
            {/* Downward percolation arrows */}
            <div className="absolute top-1 inset-x-0 flex justify-center gap-2">
              <ArrowDown className="h-3 w-3 text-[#00C8E8] animate-raindrop-1" />
              <ArrowDown className="h-3 w-3 text-teal-300 animate-raindrop-2" />
              <ArrowDown className="h-3 w-3 text-sky-400 animate-raindrop-3" />
            </div>

            {/* Infiltration filter bed pebbles */}
            <div className="w-full h-7 bg-cyan-700/40 rounded-sm flex items-center justify-center text-[9px] font-mono text-cyan-200">
              Coarse Sand &amp; Gravel
            </div>
          </div>
        </div>

        {/* Pipeline Leak Clamp Diagram */}
        <div className="relative rounded-2xl border border-slate-200 dark:border-cyan-900/60 bg-white/70 dark:bg-[#102B40]/70 p-3 space-y-2 overflow-hidden group">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-800 dark:text-[#F1F7FC]">
            <span>Pipeline Seal</span>
            <span className="text-emerald-500 text-[9px]">Zero Loss</span>
          </div>

          <div className="relative h-20 w-full rounded-xl bg-slate-200/90 dark:bg-[#071827] overflow-hidden flex items-center justify-center border border-slate-300 dark:border-cyan-950">
            {/* Water pipe with sealed clamp */}
            <div className="relative w-full h-5 bg-gradient-to-r from-slate-400 to-slate-500 dark:from-slate-700 dark:to-slate-800 flex items-center justify-center">
              <div className="h-full w-24 bg-cyan-500/20 border-x-2 border-cyan-400 shadow-[0_0_10px_#00C8E8] animate-pulse-ring flex items-center justify-center">
                <CheckCircle2 className="h-3 w-3 text-[#00C8E8]" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
