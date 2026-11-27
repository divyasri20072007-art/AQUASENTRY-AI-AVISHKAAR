import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Camera,
  ChevronDown,
  CloudRain,
  Compass,
  Database,
  Droplets,
  Info,
  LayoutDashboard,
  MapPin,
  Menu,
  Moon,
  Radar,
  ShieldCheck,
  Sparkles,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
import { useVillage } from '../hooks/useVillageContext';
import { useTheme } from '../hooks/useThemeContext';
import { SimulatedBanner } from './RiskBadge';
import { WaterBackground } from './WaterBackground';

const NAV_ITEMS = [
  { to: '/', label: 'Home / Overview', icon: Compass, badge: 'Overview' },
  { to: '/dashboard', label: 'Main Dashboard', icon: LayoutDashboard, badge: 'Live' },
  { to: '/vision', label: 'AquaVision', icon: Camera, badge: 'CV' },
  { to: '/predict', label: 'AquaPredict', icon: CloudRain, badge: 'AI' },
  { to: '/groundwater', label: 'Groundwater Monitor', icon: Droplets, badge: 'm bgl' },
  { to: '/locate', label: 'AquaLocate (GWP)', icon: Radar, badge: 'NEW' },
  { to: '/intelligence', label: 'AquaExplain (Unified)', icon: Sparkles, badge: 'Unified' },
  { to: '/risk', label: 'Risk Analysis', icon: Activity, badge: 'Explain' },
  { to: '/actions', label: 'AquaAction (Planner)', icon: Wrench, badge: 'ROI' },
  { to: '/villages', label: 'Villages & Map', icon: MapPin },
  { to: '/sources', label: 'Data Sources & CSV', icon: Database },
  { to: '/about', label: 'About AquaSentry', icon: Info },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { villages, selectedVillageId, selectedVillage, selectVillage, loadScenario } = useVillage();
  const { toggleTheme, isDark } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);

  const handleQuickDemo = async (scenario: 'normal_sufficient' | 'reduced_rainfall_high_demand') => {
    setLoadingDemo(true);
    try {
      await loadScenario(scenario);
    } finally {
      setLoadingDemo(false);
    }
  };

  return (
    <div className="relative min-h-screen flex text-slate-900 dark:text-[#F1F7FC] transition-colors duration-300">
      {/* Dynamic Animated Living Water Background */}
      <WaterBackground />

      {/* Desktop Glass Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col bg-[#091F35]/95 dark:bg-[#071827]/95 backdrop-blur-2xl border-r border-slate-700/60 dark:border-cyan-900/40 z-20 shrink-0 shadow-2xl transition-colors duration-300">
        {/* Brand Header */}
        <div className="px-6 py-5 border-b border-slate-700/50 dark:border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="relative h-11 w-11 rounded-2xl bg-gradient-to-tr from-cyan-400 via-sky-500 to-teal-400 p-[1.5px] shadow-lg shadow-cyan-500/25 animate-float-text">
              <div className="h-full w-full rounded-[14px] bg-[#071827] flex items-center justify-center">
                <Droplets className="h-6 w-6 text-[#00C8E8] animate-pulse" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-lg tracking-tight text-white dark:text-[#F1F7FC] font-display">
                  AquaSentry
                </span>
                <span className="px-1.5 py-0.2 rounded text-[10px] font-extrabold bg-gradient-to-r from-cyan-500 to-teal-400 text-[#071827] shadow-xs">
                  AI
                </span>
              </div>
              <span className="text-[11px] text-[#A7BACB] font-medium block leading-tight mt-0.5">
                Observe · Predict · Explain · Prevent
              </span>
            </div>
          </div>
        </div>

        {/* Navigation List with Floating Highlights */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `group relative flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold tracking-wide transition-all duration-300 ${
                    isActive
                      ? 'bg-gradient-to-r from-cyan-600/30 to-sky-600/20 text-white dark:text-[#00C8E8] border border-cyan-500/50 shadow-md shadow-cyan-500/10 translate-x-1'
                      : 'text-slate-300 dark:text-[#A7BACB] hover:bg-slate-800/60 hover:text-white dark:hover:text-[#F1F7FC] hover:translate-x-1 border border-transparent'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-1.5 rounded-xl transition-all duration-300 ${
                          isActive
                            ? 'bg-cyan-500/20 text-[#00C8E8] shadow-xs shadow-cyan-500/30'
                            : 'text-slate-400 group-hover:text-cyan-400 group-hover:scale-110'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                      </div>
                      <span className="transition-colors">{item.label}</span>
                    </div>

                    {item.badge && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.2 rounded-lg transition-transform duration-300 group-hover:scale-105 ${
                          isActive
                            ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/40'
                            : 'bg-slate-800/80 text-slate-400 group-hover:text-slate-200'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}

                    {isActive && (
                      <span className="absolute left-0 top-2 bottom-2 w-1.5 rounded-r-full bg-[#00C8E8] shadow-md shadow-[#00C8E8]" />
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Pilot Sandbox Quick-Load Controller */}
        <div className="p-4 mx-3 mb-3 rounded-3xl bg-[#102B40]/80 dark:bg-[#102B40]/90 border border-cyan-800/40 shadow-inner relative overflow-hidden group">
          <div className="flex items-center gap-2 text-xs font-bold text-[#00C8E8] mb-1.5">
            <ShieldCheck className="h-4 w-4 text-[#18D6C0]" />
            <span>Srikakulam Pilot Sandbox</span>
          </div>
          <p className="text-[11px] text-[#A7BACB] leading-relaxed mb-3">
            Quick-load labeled demo scenarios for judges (never mixed with real village records):
          </p>
          <div className="space-y-1.5">
            <button
              onClick={() => handleQuickDemo('normal_sufficient')}
              disabled={loadingDemo}
              className="w-full text-left text-[11px] px-3 py-2 rounded-xl bg-emerald-950/50 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-700/60 transition-all duration-200 cursor-pointer disabled:opacity-50 flex items-center justify-between hover:scale-[1.02] active:scale-98"
            >
              <span className="font-semibold">Demo A: Normal Supply</span>
              <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-emerald-800/90 text-emerald-200 font-extrabold">Safe</span>
            </button>
            <button
              onClick={() => handleQuickDemo('reduced_rainfall_high_demand')}
              disabled={loadingDemo}
              className="w-full text-left text-[11px] px-3 py-2 rounded-xl bg-amber-950/50 hover:bg-amber-900/70 text-amber-300 border border-amber-700/60 transition-all duration-200 cursor-pointer disabled:opacity-50 flex items-center justify-between hover:scale-[1.02] active:scale-98"
            >
              <span className="font-semibold">Demo B: Drought Stress</span>
              <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-amber-800/90 text-amber-200 font-extrabold">Deficit</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-md transition-opacity"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-80 max-w-full bg-[#091F35] text-white flex flex-col h-full p-4 z-10 shadow-2xl border-r border-slate-700">
            <div className="flex items-center justify-between pb-4 border-b border-slate-700/80">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-cyan-500/20 flex items-center justify-center">
                  <Droplets className="h-5 w-5 text-[#00C8E8]" />
                </div>
                <span className="font-bold text-base">AquaSentry AI</span>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold ${
                        isActive ? 'bg-cyan-600/40 text-[#00C8E8]' : 'text-slate-300 hover:bg-slate-800/60'
                      }`
                    }
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </div>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 z-10">
        {/* Top Navigation Bar with Floating Controls and Theme Switcher */}
        <header className="sticky top-0 z-30 bg-white/85 dark:bg-[#071827]/85 backdrop-blur-xl border-b border-slate-200/80 dark:border-cyan-900/40 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors duration-300 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <p className="text-[11px] font-extrabold text-sky-700 dark:text-[#00C8E8] tracking-wider uppercase animate-float-text">
                  PILOT REGION: SRIKAKULAM DISTRICT, AP, IN
                </p>
              </div>
              <h1 className="text-sm sm:text-base font-extrabold text-[#0B2545] dark:text-[#F1F7FC] tracking-tight">
                Dual-Mode Rural Water Intelligence Platform
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Active Village Dropdown with Hover Elevation */}
            <div className="relative group">
              <select
                id="global-village-select"
                value={selectedVillageId ?? ''}
                onChange={(e) => selectVillage(Number(e.target.value))}
                className="appearance-none text-xs sm:text-sm font-semibold rounded-2xl border border-slate-300/80 dark:border-cyan-900/60 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] pl-3.5 pr-8 py-2 focus:outline-none focus:ring-2 focus:ring-[#00C8E8] transition-all shadow-xs cursor-pointer max-w-[210px] sm:max-w-[280px] truncate hover:border-cyan-400"
              >
                {villages.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.is_demo_scenario ? `[SIMULATED] ${v.name}` : `${v.name} (${v.location.mandal})`}
                  </option>
                ))}
              </select>
              <ChevronDown className="h-4 w-4 text-slate-400 absolute right-2.5 top-3 pointer-events-none group-hover:text-cyan-400 transition-colors" />
            </div>

            {selectedVillage?.is_demo_scenario && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 text-xs font-bold border border-amber-300 dark:border-amber-700 animate-badge-bob">
                <AlertTriangle className="h-3.5 w-3.5" /> Demo
              </span>
            )}

            {/* Dark / Light Mode Switcher with Smooth Rotation */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle Dark and Light theme"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="relative p-2.5 rounded-2xl border border-slate-300/80 dark:border-cyan-800/60 bg-white dark:bg-[#102B40] text-slate-700 dark:text-[#00C8E8] hover:bg-slate-100 dark:hover:bg-[#163854] transition-all duration-300 cursor-pointer shadow-xs hover:shadow-cyan-500/20 hover:scale-105 active:scale-95 group"
            >
              {isDark ? (
                <Sun className="h-4.5 w-4.5 text-[#00C8E8] transition-transform duration-500 group-hover:rotate-90" />
              ) : (
                <Moon className="h-4.5 w-4.5 text-sky-700 transition-transform duration-500 group-hover:-rotate-45" />
              )}
            </button>
          </div>
        </header>

        {/* Page Content Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto relative z-10 animate-entrance">
          <SimulatedBanner
            visible={Boolean(selectedVillage?.is_demo_scenario)}
            message="This village is an isolated synthetic scenario for hackathon demonstration. Verified Srikakulam data is never fabricated."
          />
          {children}
        </main>
      </div>
    </div>
  );
};
