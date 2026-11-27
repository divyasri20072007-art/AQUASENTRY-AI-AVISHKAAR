import React from 'react';
import { Database, Server, RefreshCw, Radio, HardDrive, ShieldCheck } from 'lucide-react';
import { useTheme } from '../../hooks/useThemeContext';

interface DataPipelineVisualProps {
  className?: string;
}

export const DataPipelineVisual: React.FC<DataPipelineVisualProps> = ({ className = '' }) => {
  const { isDark } = useTheme();

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-cyan-500/30 bg-gradient-to-b ${
        isDark ? 'from-[#071827] via-[#091F35] to-[#102B40]' : 'from-slate-50 via-cyan-50 to-white'
      } p-6 sm:p-8 shadow-2xl ${className}`}
    >
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-[#00C8E8]">
            <Radio className="h-5 w-5 animate-pulse" />
          </div>
          <div>
            <h4 className="text-base font-extrabold text-slate-900 dark:text-[#F1F7FC] tracking-tight">
              Real-Time Hydro-Meteorological Ingestion Topology
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-[#A7BACB]">
              Live continuous telemetry from verified meteorological portals, CGWB stations &amp; Gram Panchayat registers
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 text-xs font-bold">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
          <span>ALL APIS OPERATIONAL</span>
        </div>
      </div>

      {/* SVG Pipeline Visualization */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        {/* Source Feeds Left Column */}
        <div className="md:col-span-4 space-y-3">
          <div className="p-3.5 rounded-2xl bg-white/70 dark:bg-[#071827]/80 border border-cyan-500/30 flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-7 rounded-lg bg-sky-500/20 flex items-center justify-center text-sky-400 font-bold text-xs">
                OM
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-[#F1F7FC]">Open-Meteo GFS/ECMWF</p>
                <p className="text-[10px] text-slate-500 dark:text-[#A7BACB]">16-Day Forecast &amp; ET0</p>
              </div>
            </div>
            <span className="text-[10px] font-bold text-[#00C8E8] bg-cyan-500/10 px-2 py-0.5 rounded-full">
              Physical
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/70 dark:bg-[#071827]/80 border border-teal-500/30 flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-7 rounded-lg bg-teal-500/20 flex items-center justify-center text-teal-400 font-bold text-xs">
                CG
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-[#F1F7FC]">CGWB / India-WRIS</p>
                <p className="text-[10px] text-slate-500 dark:text-[#A7BACB]">Groundwater Depth (m bgl)</p>
              </div>
            </div>
            <span className="text-[10px] font-bold text-[#18D6C0] bg-teal-500/10 px-2 py-0.5 rounded-full">
              Official
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/70 dark:bg-[#071827]/80 border border-indigo-500/30 flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-7 rounded-lg bg-indigo-500/20 flex items-center justify-center text-indigo-400 font-bold text-xs">
                GP
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-[#F1F7FC]">Panchayati Raj Field</p>
                <p className="text-[10px] text-slate-500 dark:text-[#A7BACB]">Well Dips &amp; Tank Volumes</p>
              </div>
            </div>
            <span className="text-[10px] font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full">
              Ground Truth
            </span>
          </div>
        </div>

        {/* Central Moving Stream Conduit */}
        <div className="md:col-span-4 h-32 flex flex-col items-center justify-center relative">
          <svg className="w-full h-full" viewBox="0 0 200 80">
            <defs>
              <linearGradient id="pipeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#00C8E8" />
                <stop offset="50%" stopColor="#18D6C0" />
                <stop offset="100%" stopColor="#38bdf8" />
              </linearGradient>
            </defs>
            {/* Top stream */}
            <path d="M 10 20 C 70 20, 100 40, 190 40" fill="none" stroke="url(#pipeGrad)" strokeWidth="2.5" strokeDasharray="4 4" className="animate-pulse" />
            {/* Mid stream */}
            <path d="M 10 40 L 190 40" fill="none" stroke="url(#pipeGrad)" strokeWidth="3" />
            {/* Bottom stream */}
            <path d="M 10 60 C 70 60, 100 40, 190 40" fill="none" stroke="url(#pipeGrad)" strokeWidth="2.5" strokeDasharray="4 4" className="animate-pulse" />

            {/* Central Stream Pulse Ball */}
            <circle cx="100" cy="40" r="16" fill={isDark ? '#071827' : '#ffffff'} stroke="#00C8E8" strokeWidth="2" />
            <circle cx="100" cy="40" r="8" fill="#18D6C0" className="animate-ping" opacity="0.7" />
          </svg>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#00C8E8]">
            ETL &amp; Validation Pipeline
          </span>
        </div>

        {/* Local Storage & Cache Right Column */}
        <div className="md:col-span-4 p-5 rounded-2xl bg-white/70 dark:bg-[#071827]/80 border border-cyan-500/40 shadow-xl space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-[#00C8E8]">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <h5 className="text-xs font-bold text-slate-900 dark:text-[#F1F7FC]">SQLite Local Storage</h5>
              <p className="text-[10px] text-slate-500 dark:text-[#A7BACB]">WAL Mode · 100% Offline Capable</p>
            </div>
          </div>
          <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-[#A7BACB] pt-1 border-t border-slate-200/50 dark:border-cyan-900/30">
            <div className="flex items-center justify-between">
              <span>Provenance Auditing:</span>
              <span className="text-emerald-500 font-bold">SHA-256 Hashed</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Fallbacks:</span>
              <span className="text-[#00C8E8] font-bold">Historical IMD Normals</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Duplicate Handling:</span>
              <span className="text-slate-500 dark:text-[#A7BACB]">Strict Deduplication</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
