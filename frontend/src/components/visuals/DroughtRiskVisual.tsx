import React from 'react';
import { AlertTriangle, Droplet, ShieldAlert, Sun, Wind } from 'lucide-react';
import { useTheme } from '../../hooks/useThemeContext';

interface DroughtRiskVisualProps {
  score?: number;
  category?: 'Low' | 'Moderate' | 'High' | 'Critical' | string;
  bufferDays?: number | null;
  rainfallStatus?: string;
  aquiferTrend?: string;
  className?: string;
}

export const DroughtRiskVisual: React.FC<DroughtRiskVisualProps> = ({
  score = 65,
  category = 'High',
  bufferDays = 7,
  rainfallStatus = 'Below Normal (-22%)',
  aquiferTrend = 'Falling (-0.35m)',
  className = '',
}) => {
  const { isDark } = useTheme();

  // Determine dynamic severity colors
  const isCritical = category === 'Critical' || score >= 75;
  const isHigh = category === 'High' || (score >= 50 && score < 75);
  const isModerate = category === 'Moderate' || (score >= 25 && score < 50);

  const primaryAccent = isCritical ? '#f43f5e' : isHigh ? '#f97316' : isModerate ? '#eab308' : '#10b981';
  const badgeBg = isCritical ? 'bg-rose-500/20 text-rose-300 border-rose-500/40' : isHigh ? 'bg-orange-500/20 text-orange-300 border-orange-500/40' : isModerate ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-cyan-500/30 bg-gradient-to-b ${
        isDark ? 'from-[#071827] via-[#091F35] to-[#102B40]' : 'from-slate-50 via-sky-50 to-white'
      } p-6 sm:p-8 shadow-2xl ${className}`}
    >
      {/* Background atmospheric heatwave / water aura */}
      <div
        className="absolute -top-20 -right-20 w-80 h-80 rounded-full blur-3xl pointer-events-none opacity-20"
        style={{ backgroundColor: primaryAccent }}
      />

      {/* Header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2.5">
          <div
            className="h-9 w-9 rounded-xl flex items-center justify-center border shadow-md animate-bounce"
            style={{ backgroundColor: `${primaryAccent}20`, borderColor: `${primaryAccent}40`, color: primaryAccent }}
          >
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-base font-extrabold text-slate-900 dark:text-[#F1F7FC] tracking-tight flex items-center gap-2">
              Hydro-Climatic Vulnerability Gauge
              <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border uppercase ${badgeBg}`}>
                {category} Risk
              </span>
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-[#A7BACB]">
              Integrated Multi-Factor Shortage Probability &amp; Water Balance Stress Indicator
            </p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-2xl sm:text-3xl font-black tracking-tight" style={{ color: primaryAccent }}>
            {score}
            <span className="text-xs font-semibold text-slate-400">/100</span>
          </span>
          <span className="block text-[10px] font-semibold text-slate-400">Heuristic Severity</span>
        </div>
      </div>

      {/* Interactive Visual Graphic: Watershed Landscape Cross-section under Stress */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Animated Watershed Stress SVG */}
        <div className="md:col-span-7 rounded-2xl border border-slate-200/80 dark:border-cyan-900/40 p-4 bg-white/50 dark:bg-[#071827]/70 backdrop-blur-sm relative overflow-hidden">
          <svg className="w-full h-44" viewBox="0 0 400 180" fill="none">
            <defs>
              {/* Sun & atmospheric rays */}
              <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="groundGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={isDark ? '#475569' : '#94a3b8'} />
                <stop offset="40%" stopColor={isDark ? '#334155' : '#64748b'} />
                <stop offset="100%" stopColor={isDark ? '#1e293b' : '#475569'} />
              </linearGradient>
              <linearGradient id="waterTableGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#00C8E8" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0.4" />
              </linearGradient>
            </defs>

            {/* Sun & Evapotranspiration Heat Waves */}
            <circle cx="340" cy="40" r="28" fill="url(#sunGlow)" />
            <circle cx="340" cy="40" r="14" fill="#fbbf24" />
            <path
              d="M 280 50 Q 290 40 300 50 T 320 50"
              stroke="#fbbf24"
              strokeWidth="1.5"
              strokeDasharray="2 2"
              className="animate-pulse"
              opacity="0.7"
            />
            <path
              d="M 260 65 Q 275 55 290 65 T 310 65"
              stroke="#fbbf24"
              strokeWidth="1.5"
              strokeDasharray="2 2"
              className="animate-pulse"
              opacity="0.5"
            />

            {/* Topography: Village hill, valley reservoir and fields */}
            <path
              d="M 0 110 Q 70 80 150 100 Q 220 120 280 105 Q 340 90 400 110 L 400 180 L 0 180 Z"
              fill="url(#groundGrad)"
            />

            {/* Village Reservoir Basin */}
            <path
              d="M 180 112 Q 220 125 260 112 Z"
              fill={isDark ? '#0f172a' : '#cbd5e1'}
            />
            {/* Water layer in reservoir based on score */}
            <path
              d={`M 185 ${114 + (score > 70 ? 6 : score > 40 ? 3 : 0)} Q 220 ${
                124 - (score > 70 ? 4 : 0)
              } 255 ${114 + (score > 70 ? 6 : score > 40 ? 3 : 0)} Z`}
              fill="#00C8E8"
              opacity={score > 80 ? 0.4 : 0.85}
              className="animate-pulse"
            />

            {/* Subsurface Water Table Aquifer */}
            <path
              d={`M 0 ${140 + (score / 100) * 15} Q 150 ${135 + (score / 100) * 15} 400 ${
                142 + (score / 100) * 15
              } L 400 180 L 0 180 Z`}
              fill="url(#waterTableGrad)"
            />

            {/* Animated Groundwater flow arrows / droplets */}
            <circle cx="80" cy="160" r="3" fill="#00C8E8" className="animate-ping" opacity="0.6" />
            <circle cx="210" cy="165" r="3.5" fill="#18D6C0" className="animate-ping" opacity="0.7" />
            <circle cx="320" cy="158" r="3" fill="#00C8E8" className="animate-ping" opacity="0.5" />

            {/* Village Over-head Tank Marker */}
            <rect x="85" y="68" width="22" height="18" rx="3" fill="#0284c7" stroke="#38bdf8" strokeWidth="1.5" />
            <line x1="90" y1="86" x2="90" y2="105" stroke="#94a3b8" strokeWidth="2" />
            <line x1="102" y1="86" x2="102" y2="105" stroke="#94a3b8" strokeWidth="2" />
            <text x="96" y="81" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">OHT</text>

            {/* Tube-well sounder line */}
            <line x1="220" y1="95" x2="220" y2={140 + (score / 100) * 15} stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 2" />
            <circle cx="220" cy={140 + (score / 100) * 15} r="3" fill="#38bdf8" />
            <text x="225" y="105" fill={isDark ? '#A7BACB' : '#475569'} fontSize="8" fontWeight="bold">Well (m bgl)</text>
          </svg>

          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#A7BACB] mt-2 pt-2 border-t border-slate-200/50 dark:border-cyan-900/30">
            <span className="flex items-center gap-1">
              <Sun className="h-3.5 w-3.5 text-amber-500" />
              Evapotranspiration Peak
            </span>
            <span className="flex items-center gap-1">
              <Droplet className="h-3.5 w-3.5 text-[#00C8E8]" />
              Groundwater Aquifer Depletion Line
            </span>
          </div>
        </div>

        {/* 3 Core Hydro Diagnostic Pillars */}
        <div className="md:col-span-5 space-y-3">
          <div className="p-3.5 rounded-2xl bg-white/60 dark:bg-[#071827]/70 border border-slate-200/80 dark:border-cyan-900/40">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-[#A7BACB]">Storage Buffer Horizon</span>
              <span className="text-xs font-extrabold text-[#00C8E8]">
                {bufferDays !== null ? `${bufferDays} Days Left` : 'Adequate Buffer'}
              </span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${Math.min(100, Math.max(10, ((bufferDays ?? 15) / 15) * 100))}%`,
                  backgroundColor: primaryAccent,
                }}
              />
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/60 dark:bg-[#071827]/70 border border-slate-200/80 dark:border-cyan-900/40">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-[#A7BACB]">Precipitation Anomaly</span>
              <span className="text-xs font-extrabold text-slate-900 dark:text-[#F1F7FC]">{rainfallStatus}</span>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-[#A7BACB]">
              Open-Meteo physical 16-day forecast vs IMD historical district normal
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/60 dark:bg-[#071827]/70 border border-slate-200/80 dark:border-cyan-900/40">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-[#A7BACB]">Groundwater Drawdown</span>
              <span className="text-xs font-extrabold text-amber-500">{aquiferTrend}</span>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-[#A7BACB]">
              CGWB station observation depth trend (m bgl)
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
