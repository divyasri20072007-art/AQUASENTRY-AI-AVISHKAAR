import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

export const RiskBadge: React.FC<{ category?: string | null; size?: 'sm' | 'md' | 'lg' }> = ({
  category,
  size = 'sm',
}) => {
  const norm = (category || 'Unknown').toLowerCase();

  const styles: Record<string, { light: string; dark: string; dot: string }> = {
    low: {
      light: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dark: 'dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/50',
      dot: 'bg-emerald-500',
    },
    moderate: {
      light: 'bg-amber-50 text-amber-700 border-amber-200',
      dark: 'dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/50',
      dot: 'bg-amber-500',
    },
    high: {
      light: 'bg-orange-50 text-orange-700 border-orange-200',
      dark: 'dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-700/50',
      dot: 'bg-orange-500',
    },
    critical: {
      light: 'bg-rose-50 text-rose-700 border-rose-200',
      dark: 'dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-600/60 dark:shadow-rose-900/30',
      dot: 'bg-rose-500',
    },
    'unsuitable / unclear': {
      light: 'bg-slate-100 text-slate-700 border-slate-300',
      dark: 'dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700',
      dot: 'bg-slate-400',
    },
  };

  const current = styles[norm] || {
    light: 'bg-slate-100 text-slate-700 border-slate-200',
    dark: 'dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dot: 'bg-slate-400',
  };

  const sizeClasses = {
    sm: 'px-2.5 py-0.5 text-xs',
    md: 'px-3 py-1 text-xs font-semibold',
    lg: 'px-3.5 py-1.5 text-sm font-bold',
  }[size];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold border transition-all duration-200 ${sizeClasses} ${current.light} ${current.dark}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full animate-pulse ${current.dot}`} />
      <span>{category || 'Unknown'}</span>
    </span>
  );
};

export const ProvenanceBadge: React.FC<{ provenance?: string | null; isSimulated?: boolean }> = ({
  provenance,
  isSimulated,
}) => {
  if (isSimulated || provenance === 'simulated_demo') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100/90 text-amber-900 border border-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-600/50 shadow-xs">
        <AlertTriangle className="h-3 w-3 shrink-0" />
        <span>SIMULATED DEMO</span>
      </span>
    );
  }

  const map: Record<string, { label: string; light: string; dark: string }> = {
    official_observation: {
      label: 'Official Dataset (CGWB/WRIS)',
      light: 'bg-sky-50 text-sky-800 border-sky-200',
      dark: 'dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
    },
    weather_api_estimate: {
      label: 'Open-Meteo Archive',
      light: 'bg-cyan-50 text-cyan-800 border-cyan-200',
      dark: 'dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800/60',
    },
    weather_api_forecast: {
      label: 'Open-Meteo Forecast',
      light: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      dark: 'dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60',
    },
    user_entered: {
      label: 'Field User Entry',
      light: 'bg-slate-100 text-slate-700 border-slate-200',
      dark: 'dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700',
    },
  };

  const item = map[provenance || ''] || {
    label: provenance || 'Recorded Data',
    light: 'bg-slate-100 text-slate-700 border-slate-200',
    dark: 'dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${item.light} ${item.dark}`}
    >
      {item.label}
    </span>
  );
};

export const SimulatedBanner: React.FC<{ visible?: boolean; message?: string | null }> = ({
  visible,
  message,
}) => {
  if (!visible) return null;
  return (
    <div className="relative overflow-hidden mb-6 rounded-xl border border-amber-300/80 bg-amber-50/95 dark:bg-amber-950/40 dark:border-amber-500/50 p-4 text-amber-950 dark:text-amber-100 shadow-sm backdrop-blur-sm transition-all">
      <div className="flex items-start gap-3 relative z-10">
        <div className="h-8 w-8 rounded-lg bg-amber-200/90 dark:bg-amber-900/70 flex items-center justify-center shrink-0 text-amber-900 dark:text-amber-200">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div className="text-xs sm:text-sm">
          <p className="font-extrabold tracking-wider text-amber-900 dark:text-amber-200 uppercase">
            SIMULATED DEMONSTRATION DATA – NOT A REAL OBSERVATION
          </p>
          <p className="text-amber-800 dark:text-amber-300/90 mt-0.5 font-normal">
            {message && message !== 'SIMULATED DEMONSTRATION DATA – NOT A REAL OBSERVATION'
              ? message
              : 'This village dataset was loaded as an isolated synthetic scenario for hackathon demonstration. It is never merged with verified Srikakulam district ground measurements.'}
          </p>
        </div>
      </div>
      <div className="absolute -right-6 -bottom-6 w-32 h-32 rounded-full bg-amber-400/10 dark:bg-amber-400/5 blur-xl pointer-events-none" />
    </div>
  );
};
