import React from 'react';
import { Cloud, Droplets, Mountain, Waves, Home, Compass } from 'lucide-react';

export interface EcosystemFlowVisualProps {
  className?: string;
}

export const EcosystemFlowVisual: React.FC<EcosystemFlowVisualProps> = ({ className = '' }) => {
  return (
    <div
      className={`relative w-full rounded-3xl overflow-hidden border border-slate-200/80 dark:border-cyan-900/40 bg-gradient-to-br from-slate-900/90 via-[#071827] to-[#0A2239] p-6 text-white shadow-2xl ${className}`}
    >
      <div className="flex items-center justify-between border-b border-cyan-900/40 pb-3 mb-4">
        <div className="flex items-center gap-2">
          <Waves className="h-5 w-5 text-[#00C8E8] animate-pulse" />
          <h3 className="font-extrabold text-sm sm:text-base tracking-tight text-white">
            Srikakulam Rural Water Watershed Ecosystem
          </h3>
        </div>
        <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-[#00C8E8] border border-cyan-400/30 animate-badge-bob">
          Closed-Loop Hydrology
        </span>
      </div>

      {/* SVG Watershed Landscape */}
      <div className="relative h-48 w-full rounded-2xl overflow-hidden border border-cyan-950 bg-gradient-to-b from-[#071827] via-[#091F35] to-[#0B2545]">
        {/* Animated Mountain Ridges */}
        <div className="absolute bottom-16 left-0 right-0 h-28 pointer-events-none opacity-40">
          <svg viewBox="0 0 1000 200" preserveAspectRatio="none" className="w-full h-full fill-slate-700 dark:fill-slate-800">
            <path d="M0 200 L120 70 L260 160 L420 40 L600 170 L780 60 L920 140 L1000 200 Z" />
          </svg>
        </div>

        {/* Monsoon Rain Clouds drifting */}
        <div className="absolute top-2 left-8 animate-cloud-drift flex flex-col items-center">
          <Cloud className="h-8 w-8 text-sky-300 drop-shadow-[0_2px_10px_#00C8E8]" fill="currentColor" fillOpacity={0.7} />
          <div className="flex gap-1.5 mt-1">
            <div className="w-0.5 h-2.5 rounded-full bg-[#00C8E8] animate-raindrop-1" />
            <div className="w-0.5 h-3 rounded-full bg-cyan-300 animate-raindrop-2" />
            <div className="w-0.5 h-2 rounded-full bg-teal-300 animate-raindrop-3" />
          </div>
        </div>

        <div className="absolute top-4 right-16 animate-cloud-drift flex flex-col items-center" style={{ animationDelay: '4s' }}>
          <Cloud className="h-7 w-7 text-sky-400 drop-shadow-[0_2px_10px_#18D6C0]" fill="currentColor" fillOpacity={0.6} />
          <div className="flex gap-1.5 mt-1">
            <div className="w-0.5 h-2.5 rounded-full bg-[#18D6C0] animate-raindrop-2" />
            <div className="w-0.5 h-2 rounded-full bg-cyan-400 animate-raindrop-1" />
          </div>
        </div>

        {/* Winding Flowing River Ribbon */}
        <div className="absolute inset-0 flex items-center pointer-events-none">
          <svg viewBox="0 0 1000 200" preserveAspectRatio="none" className="w-full h-full">
            <path
              d="M0 130 Q250 80 500 140 T1000 110"
              fill="none"
              stroke="#00C8E8"
              strokeWidth="6"
              strokeLinecap="round"
              className="drop-shadow-[0_0_12px_#00C8E8]"
            />
            <path
              d="M0 130 Q250 80 500 140 T1000 110"
              fill="none"
              stroke="#18D6C0"
              strokeWidth="2"
              strokeDasharray="12 12"
              className="animate-aquifer-flow"
            />
          </svg>
        </div>

        {/* Watershed Nodes / Check-Dam / Village Tank */}
        <div className="absolute bottom-4 left-6 flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#071827]/85 border border-cyan-800 text-[10px] font-bold text-cyan-300">
          <Mountain className="h-3.5 w-3.5 text-cyan-400" />
          <span>Highland Catchment</span>
        </div>

        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#071827]/85 border border-teal-800 text-[10px] font-bold text-teal-300">
          <Waves className="h-3.5 w-3.5 text-[#18D6C0]" />
          <span>Check Dam &amp; Pond</span>
        </div>

        <div className="absolute bottom-4 right-6 flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#071827]/85 border border-sky-800 text-[10px] font-bold text-sky-300">
          <Home className="h-3.5 w-3.5 text-sky-400" />
          <span>Village OHT &amp; Wells</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 text-xs text-slate-300 dark:text-[#A7BACB]">
        <div className="p-3 rounded-2xl bg-white/5 border border-cyan-900/40">
          <strong className="text-white block mb-0.5">1. Catchment &amp; Infiltration:</strong>
          Rainfall captured across Eastern Ghats slopes replenishes unconfined alluvium.
        </div>
        <div className="p-3 rounded-2xl bg-white/5 border border-teal-900/40">
          <strong className="text-white block mb-0.5">2. Visual Monitoring:</strong>
          AquaVision evaluates visible surface water in tanks, ponds, and wells.
        </div>
        <div className="p-3 rounded-2xl bg-white/5 border border-sky-900/40">
          <strong className="text-white block mb-0.5">3. Predictive Prevention:</strong>
          AquaPredict models water balance to deploy targeted Gram Panchayat actions.
        </div>
      </div>
    </div>
  );
};
