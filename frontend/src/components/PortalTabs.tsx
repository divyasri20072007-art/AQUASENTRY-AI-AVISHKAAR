import React from 'react';
import { useSearchParams } from 'react-router-dom';

export interface PortalTabItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: string;
}

interface PortalTabsProps {
  tabs: PortalTabItem[];
  activeTab: string;
  onChange?: (tabId: string) => void;
  paramName?: string;
  ariaLabel?: string;
}

export function usePortalTab(tabs: PortalTabItem[], defaultTab?: string, paramName = 'tab') {
  const [searchParams, setSearchParams] = useSearchParams();
  const fallback = defaultTab ?? tabs[0]?.id ?? '';
  const requested = searchParams.get(paramName);
  const activeTab = requested && tabs.some((t) => t.id === requested) ? requested : fallback;

  const setActiveTab = (tabId: string) => {
    const next = new URLSearchParams(searchParams);
    if (tabId === fallback) {
      next.delete(paramName);
    } else {
      next.set(paramName, tabId);
    }
    setSearchParams(next, { replace: true });
  };

  return { activeTab, setActiveTab };
}

export const PortalTabs: React.FC<PortalTabsProps> = ({
  tabs,
  activeTab,
  onChange,
  ariaLabel = 'Module sections',
}) => {
  return (
    <div
      className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin"
      role="tablist"
      aria-label={ariaLabel}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange?.(tab.id)}
            className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all duration-200 cursor-pointer ${
              active
                ? 'bg-gradient-to-r from-cyan-500/25 to-teal-500/20 text-sky-900 dark:text-[#00C8E8] border-cyan-500/60 shadow-sm'
                : 'bg-white/75 dark:bg-[#0D253A]/75 text-slate-600 dark:text-[#A7BACB] border-slate-200/80 dark:border-cyan-900/40 hover:border-cyan-400/50 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {Icon && <Icon className={`h-3.5 w-3.5 ${active ? 'text-cyan-600 dark:text-[#00C8E8]' : ''}`} />}
            <span>{tab.label}</span>
            {tab.badge && (
              <span
                className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-md ${
                  active
                    ? 'bg-cyan-500/25 text-cyan-800 dark:text-cyan-200'
                    : 'bg-slate-200/80 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
