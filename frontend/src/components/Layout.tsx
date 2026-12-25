import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ChevronDown,
  ClipboardList,
  Database,
  Download,
  Droplets,
  Languages,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Moon,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  Smartphone,
  Sprout,
  Sun,
  UserCircle2,
  Volume1,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { useVillage } from '../hooks/useVillageContext';
import { useTheme } from '../hooks/useThemeContext';
import { usePortal } from '../hooks/usePortalContext';
import { useVoiceGuidance } from '../hooks/useVoiceGuidance';
import { getT } from '../i18n/translations';
import { ROUTE_VOICE_MESSAGES, pickVoiceMessage } from '../i18n/voiceMessages';
import { WaterBackground } from './WaterBackground';
import { WaterDropLogo } from './WaterDropLogo';

interface NavItem {
  to: string;
  labelKey: keyof ReturnType<typeof getT>;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const CITIZEN_NAV_ITEMS: NavItem[] = [
  { to: '/citizen/dashboard', labelKey: 'navDashboard', icon: LayoutDashboard },
  { to: '/citizen/agri', labelKey: 'navAquaAgri', icon: Sprout },
  { to: '/citizen/water', labelKey: 'navWaterSummary', icon: Droplets },
  { to: '/citizen/complaints', labelKey: 'navComplaints', icon: ClipboardList },
  { to: '/citizen/assistant', labelKey: 'navAssistant', icon: MessageSquareText, badge: 'తెలుగు' },
  { to: '/citizen/profile', labelKey: 'navProfile', icon: UserCircle2 },
];

const OFFICER_NAV_ITEMS: NavItem[] = [
  { to: '/officer/dashboard', labelKey: 'navDashboard', icon: LayoutDashboard, badge: 'Overview' },
  { to: '/officer/aquawater', labelKey: 'navAquaWater', icon: Waves, badge: 'AI' },
  { to: '/officer/aquaground', labelKey: 'navAquaGround', icon: Layers, badge: 'GWP' },
  { to: '/officer/aquaagri', labelKey: 'navAquaAgri', icon: Sprout, badge: 'NDVI' },
  { to: '/officer/complaints', labelKey: 'navComplaintMgmt', icon: ClipboardList, badge: 'GIS' },
  { to: '/officer/data', labelKey: 'navDataMgmt', icon: Database, badge: 'Sync' },
  { to: '/officer/settings', labelKey: 'navSettings', icon: Settings },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { villages, selectedVillageId, selectVillage } = useVillage();
  const { toggleTheme, isDark } = useTheme();
  const { portal, language, setLanguage, authUser, logoutSession, isOfficer } = usePortal();
  const {
    enabled: voiceEnabled,
    muted: voiceMuted,
    speaking: voiceSpeaking,
    lastText: voiceLastText,
    availability: voiceAvailability,
    fallbackNotice,
    dismissFallback,
    toggleEnabled: toggleVoiceEnabled,
    toggleMute: toggleVoiceMute,
    guideAction,
    speakText,
    replayLast,
    stopSpeech,
    canInstall,
    isInstalled,
    promptInstall,
    showInstallGuide,
    setShowInstallGuide,
    updateAvailable,
    applyAppUpdate,
  } = useVoiceGuidance();
  const t = getT(language);
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeNavItems = portal === 'officer' ? OFFICER_NAV_ITEMS : CITIZEN_NAV_ITEMS;
  const portalHome = portal === 'officer' ? '/officer/dashboard' : '/citizen/dashboard';
  const portalLabel = portal === 'officer' ? t.officerPortal : t.citizenPortal;
  const portalSubtitle = portal === 'officer' ? t.officerSubtitle : t.citizenSubtitle;

  const handleLogout = async () => {
    setMobileOpen(false);
    await logoutSession();
    navigate('/', { replace: true });
  };

  const handleLanguageChange = (nextLang: 'en' | 'te') => {
    setLanguage(nextLang);
    guideAction(nextLang === 'te' ? 'lang_te' : 'lang_en', nextLang);
  };

  const handleNavClick = (to: string) => {
    const msg = ROUTE_VOICE_MESSAGES[to];
    if (msg && location.pathname === to) {
      speakText(pickVoiceMessage(msg, language), language);
    }
  };

  const renderUserCard = () => (
    <div className="p-3 m-3 rounded-2xl bg-[#0a233b]/90 border border-cyan-500/25 space-y-2.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
          isOfficer
            ? 'bg-sky-500/20 text-sky-300 border border-sky-400/35'
            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
        }`}>
          {isOfficer ? <ShieldCheck className="h-4.5 w-4.5" /> : <UserCircle2 className="h-4.5 w-4.5" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-white truncate">{authUser?.full_name || 'User'}</p>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300/90">
            {isOfficer ? (language === 'te' ? 'అధికారి' : 'Authorised Officer') : (language === 'te' ? 'పౌరుడు' : 'Citizen Account')}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={handleLogout}
        className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] font-bold bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/40 text-slate-200 hover:text-rose-200 cursor-pointer transition-all"
      >
        <LogOut className="h-3.5 w-3.5" />
        <span>{language === 'te' ? 'లాగ్ అవుట్' : 'Sign Out'}</span>
      </button>
    </div>
  );

  return (
    <div className="relative min-h-screen flex text-slate-900 dark:text-[#F1F7FC] transition-colors duration-300">
      <WaterBackground />

      {/* Desktop Glass Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col bg-[#091F35]/95 dark:bg-[#071827]/95 backdrop-blur-2xl border-r border-slate-700/60 dark:border-cyan-900/40 z-20 shrink-0 shadow-2xl transition-colors duration-300">
        <div className="px-6 py-5 border-b border-slate-700/50 dark:border-slate-800/80">
          <button
            type="button"
            onClick={() => navigate(portalHome)}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <WaterDropLogo size="md" animated />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-lg tracking-tight text-white font-display">AquaSentry</span>
                <span className="px-1.5 py-0.2 rounded text-[10px] font-extrabold bg-gradient-to-r from-cyan-500 to-teal-400 text-[#071827]">AI</span>
              </div>
              <span className="text-[11px] text-[#A7BACB] font-medium block leading-tight mt-0.5">{t.tagline}</span>
            </div>
          </button>
        </div>

        <div className="px-5 pt-4 pb-1 flex items-center justify-between">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-400/90">{portalLabel}</span>
          <span className="text-[10px] text-slate-400 font-medium">{activeNavItems.length} {t.pages}</span>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {activeNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => handleNavClick(item.to)}
                className={({ isActive }) =>
                  `group relative flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold tracking-wide transition-all duration-300 ${
                    isActive
                      ? 'bg-gradient-to-r from-cyan-600/30 to-sky-600/20 text-white dark:text-[#00C8E8] border border-cyan-500/50 shadow-md shadow-cyan-500/10 translate-x-1'
                      : 'text-slate-300 dark:text-[#A7BACB] hover:bg-slate-800/60 hover:text-white hover:translate-x-1 border border-transparent'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-3">
                      <div className={`p-1.5 rounded-xl transition-all ${isActive ? 'bg-cyan-500/20 text-[#00C8E8]' : 'text-slate-400 group-hover:text-cyan-400'}`}>
                        <Icon className="h-4 w-4 shrink-0" />
                      </div>
                      <span>{t[item.labelKey]}</span>
                    </div>
                    {item.badge && (
                      <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-lg ${isActive ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/40' : 'bg-slate-800/80 text-slate-400'}`}>
                        {item.badge}
                      </span>
                    )}
                    {isActive && <span className="absolute left-0 top-2 bottom-2 w-1.5 rounded-r-full bg-[#00C8E8]" />}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
        {renderUserCard()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md" onClick={() => setMobileOpen(false)} />
          <div className="relative w-80 max-w-full bg-[#091F35] text-white flex flex-col h-full p-4 z-10 shadow-2xl border-r border-slate-700">
            <div className="flex items-center justify-between pb-3 border-b border-slate-700/80">
              <div className="flex items-center gap-2.5">
                <WaterDropLogo size="sm" animated />
                <span className="font-bold text-base">AquaSentry AI</span>
              </div>
              <button onClick={() => setMobileOpen(false)} className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-300 cursor-pointer" aria-label="Close navigation">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="px-2 pt-3 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-cyan-400/90">{portalLabel}</div>
            <nav className="flex-1 py-1 space-y-1 overflow-y-auto">
              {activeNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => {
                      setMobileOpen(false);
                      handleNavClick(item.to);
                    }}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold ${
                        isActive ? 'bg-cyan-600/40 text-[#00C8E8]' : 'text-slate-300 hover:bg-slate-800/60'
                      }`
                    }
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      <span>{t[item.labelKey]}</span>
                    </div>
                  </NavLink>
                );
              })}
            </nav>
            {renderUserCard()}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 z-10">
        {updateAvailable && (
          <div className="bg-cyan-600 text-white px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 z-40">
            <div className="flex items-center gap-2">
              <RefreshCw className="h-3.5 w-3.5 shrink-0" />
              <span>
                {language === 'te'
                  ? 'కొత్త వెర్షన్ అందుబాటులో ఉంది. తాజా మార్పుల కోసం యాప్‌ను రిఫ్రెష్ చేయండి.'
                  : 'A new version of AquaSentry AI is available. Refresh to apply updates safely.'}
              </span>
            </div>
            <button
              type="button"
              onClick={applyAppUpdate}
              className="px-3 py-1 rounded-lg bg-white text-cyan-900 font-bold hover:bg-cyan-50 cursor-pointer"
            >
              {language === 'te' ? 'రిఫ్రెష్ చేయండి' : 'Refresh App'}
            </button>
          </div>
        )}
        <header className="sticky top-0 z-30 bg-white/85 dark:bg-[#071827]/85 backdrop-blur-xl border-b border-slate-200/80 dark:border-cyan-900/40 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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
                <p className="text-[11px] font-extrabold text-sky-700 dark:text-[#00C8E8] tracking-wider uppercase">
                  {portalLabel} · {language === 'te' ? 'ఆంధ్రప్రదేశ్' : 'Andhra Pradesh'}
                </p>
              </div>
              <h1 className="text-sm sm:text-base font-extrabold text-[#0B2545] dark:text-[#F1F7FC] tracking-tight">
                {portalSubtitle}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Global Language Switcher: English / తెలుగు */}
            <div className="inline-flex items-center gap-1 p-1 rounded-2xl border border-slate-300/80 dark:border-cyan-800/60 bg-white/90 dark:bg-[#102B40]" role="group" aria-label="Choose Language">
              <Languages className="h-3.5 w-3.5 text-cyan-600 dark:text-[#00C8E8] ml-1.5 mr-0.5" />
              <button
                type="button"
                aria-pressed={language === 'en'}
                onClick={() => handleLanguageChange('en')}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer transition-all ${
                  language === 'en' ? 'bg-cyan-500 text-slate-950 shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                English
              </button>
              <button
                type="button"
                aria-pressed={language === 'te'}
                onClick={() => handleLanguageChange('te')}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer transition-all ${
                  language === 'te' ? 'bg-cyan-500 text-slate-950 shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                తెలుగు
              </button>
            </div>

            {/* Voice Guidance Controls (ON/OFF, Mute/Unmute, Replay) */}
            <div
              className="inline-flex items-center gap-1 p-1 rounded-2xl border border-slate-300/80 dark:border-cyan-800/60 bg-white/90 dark:bg-[#102B40]"
              role="group"
              aria-label={language === 'te' ? 'వాయిస్ గైడెన్స్ నియంత్రణలు' : 'Voice Guidance Controls'}
            >
              <button
                type="button"
                onClick={toggleVoiceEnabled}
                aria-pressed={voiceEnabled}
                aria-label={voiceEnabled ? 'Turn off voice guidance' : 'Turn on voice guidance'}
                title={
                  voiceEnabled
                    ? language === 'te'
                      ? 'వాయిస్ గైడెన్స్ ఆన్‌లో ఉంది (ఆఫ్ చేయడానికి క్లిక్ చేయండి)'
                      : 'Voice guidance ON (click to turn off)'
                    : language === 'te'
                    ? 'వాయిస్ గైడెన్స్ ఆఫ్‌లో ఉంది (ఆన్ చేయడానికి క్లిక్ చేయండి)'
                    : 'Voice guidance OFF (click to turn on)'
                }
                className={`relative inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-bold cursor-pointer transition-all ${
                  voiceEnabled
                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent'
                }`}
              >
                {voiceSpeaking && (
                  <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
                )}
                {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{voiceEnabled ? (language === 'te' ? 'వాయిస్ ఆన్' : 'Voice') : (language === 'te' ? 'ఆఫ్' : 'Off')}</span>
              </button>
              <button
                type="button"
                onClick={toggleVoiceMute}
                disabled={!voiceEnabled}
                aria-pressed={voiceMuted}
                aria-label={voiceMuted ? 'Unmute voice guidance' : 'Mute voice guidance'}
                title={voiceMuted ? 'Unmute audio' : 'Mute audio'}
                className={`p-1.5 rounded-xl transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  voiceMuted
                    ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {voiceMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume1 className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={replayLast}
                aria-label="Replay last voice explanation"
                title={language === 'te' ? 'చివరి వివరణను మళ్లీ వినండి' : 'Replay last explanation'}
                className="p-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Install AquaSentry PWA Button */}
            {!isInstalled && (
              <button
                type="button"
                onClick={() => void promptInstall()}
                aria-label="Install AquaSentry AI App"
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-[11px] font-bold cursor-pointer transition-all shadow-xs ${
                  canInstall
                    ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 hover:brightness-110'
                    : 'border border-cyan-500/50 bg-cyan-500/10 text-sky-800 dark:text-[#00C8E8] hover:bg-cyan-500/20'
                }`}
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {language === 'te' ? 'యాప్ ఇన్‌స్టాల్' : canInstall ? 'Install AquaSentry' : 'Install App'}
                </span>
              </button>
            )}

            {/* Active District & Village Dropdown (All 26 AP Districts) */}
            <div className="relative group">
              <select
                id="global-village-select"
                value={selectedVillageId ?? ''}
                onChange={(e) => selectVillage(Number(e.target.value))}
                className="appearance-none text-xs sm:text-sm font-semibold rounded-2xl border border-slate-300/80 dark:border-cyan-900/60 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] pl-3.5 pr-8 py-2 focus:outline-none focus:ring-2 focus:ring-[#00C8E8] shadow-xs cursor-pointer max-w-[230px] sm:max-w-[290px] truncate hover:border-cyan-400"
              >
                <optgroup label={t.allDistrictsGroup}>
                  {villages
                    .filter((v) => !v.is_demo_scenario && v.name.includes('(District)'))
                    .sort((a, b) => a.location.district.localeCompare(b.location.district))
                    .map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.location.district} {language === 'te' ? 'జిల్లా' : 'District'}
                      </option>
                    ))}
                </optgroup>
                <optgroup label={t.pilotVillagesGroup}>
                  {villages
                    .filter((v) => !v.is_demo_scenario && !v.name.includes('(District)'))
                    .map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.location.mandal}, {v.location.district})
                      </option>
                    ))}
                </optgroup>
              </select>
              <ChevronDown className="h-4 w-4 text-slate-400 absolute right-2.5 top-3 pointer-events-none" />
            </div>

            <button
              onClick={() => {
                toggleTheme();
                guideAction('theme_toggled');
              }}
              aria-label="Toggle Dark and Light theme"
              className="p-2.5 rounded-2xl border border-slate-300/80 dark:border-cyan-800/60 bg-white dark:bg-[#102B40] text-slate-700 dark:text-[#00C8E8] hover:bg-slate-100 dark:hover:bg-[#163854] cursor-pointer shadow-xs"
            >
              {isDark ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5 text-sky-700" />}
            </button>
          </div>
        </header>

        <main
          key={location.pathname}
          className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto relative z-10 page-transition"
        >
          {children}
        </main>
      </div>

      {/* Non-blocking Speaking Caption / Telugu Fallback Notice Toast */}
      {(voiceSpeaking || fallbackNotice) && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 right-4 z-50 max-w-sm rounded-2xl p-3.5 shadow-2xl border backdrop-blur-xl text-xs flex items-start gap-2.5 transition-all ${
            fallbackNotice
              ? 'bg-amber-950/95 border-amber-500/60 text-amber-100'
              : 'bg-[#071827]/95 border-cyan-500/50 text-slate-100'
          }`}
        >
          {fallbackNotice ? (
            <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          ) : (
            <Volume2 className="h-4 w-4 text-[#00C8E8] shrink-0 mt-0.5 animate-pulse" />
          )}
          <div className="flex-1 space-y-1">
            <p className="font-bold text-[11px] uppercase tracking-wider text-cyan-300">
              {fallbackNotice
                ? language === 'te'
                  ? 'వాయిస్ గమనిక (టెక్స్ట్ రూపంలో)'
                  : 'Voice Fallback (Text Shown)'
                : language === 'te'
                ? 'వాయిస్ గైడెన్స్ వినిపిస్తోంది'
                : 'Speaking Guidance'}
            </p>
            <p className="leading-relaxed">
              {fallbackNotice ? fallbackNotice : voiceLastText}
            </p>
            {fallbackNotice && voiceLastText && (
              <p className="text-[11px] text-amber-200/90 border-t border-amber-500/30 pt-1 mt-1">
                {voiceLastText}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              if (fallbackNotice) dismissFallback();
              else stopSpeech();
            }}
            aria-label="Close voice notice"
            className="p-1 rounded-lg hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* PWA Install Instructions Modal (for browsers without beforeinstallprompt) */}
      {showInstallGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Install AquaSentry AI"
        >
          <div className="max-w-md w-full rounded-3xl bg-white dark:bg-[#0B2236] border border-slate-200 dark:border-cyan-800/70 p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-2xl bg-cyan-500/15 flex items-center justify-center">
                  <Smartphone className="h-5 w-5 text-cyan-600 dark:text-[#00C8E8]" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {language === 'te' ? 'AquaSentry AI ఇన్‌స్టాల్ చేయండి' : 'Install AquaSentry AI'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {language === 'te'
                      ? 'మీ ఫోన్ లేదా కంప్యూటర్‌లో యాప్ లాగా వాడుకోండి'
                      : 'Add as an app on your phone or desktop'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                aria-label="Close install guide"
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-slate-700 dark:text-slate-200 leading-relaxed">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#102B40]/80 border border-slate-200 dark:border-cyan-900/50">
                <p className="font-bold text-slate-900 dark:text-cyan-300 mb-1">Android (Chrome / Edge)</p>
                <p>
                  {language === 'te'
                    ? 'బ్రౌజర్ మెనూ (⋮) తెరిచి “Install app” లేదా “Add to Home screen” ఎంచుకోండి.'
                    : 'Tap the browser menu (⋮), then select “Install app” or “Add to Home screen”.'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#102B40]/80 border border-slate-200 dark:border-cyan-900/50">
                <p className="font-bold text-slate-900 dark:text-cyan-300 mb-1">iPhone / iPad (Safari)</p>
                <p>
                  {language === 'te'
                    ? 'Share బటన్ నొక్కి “Add to Home Screen” ఎంచుకోండి.'
                    : 'Tap the Share button (↑), then choose “Add to Home Screen”.'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#102B40]/80 border border-slate-200 dark:border-cyan-900/50">
                <p className="font-bold text-slate-900 dark:text-cyan-300 mb-1">Desktop (Chrome / Edge)</p>
                <p>
                  {language === 'te'
                    ? 'అడ్రస్ బార్‌లోని ఇన్‌స్టాల్ ఐకాన్ లేదా మెనూ → “Install AquaSentry AI” క్లిక్ చేయండి.'
                    : 'Click the install icon in the address bar or open menu → “Install AquaSentry AI”.'}
                </p>
              </div>
              <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5">
                {language === 'te'
                  ? 'గమనిక: యాప్ స్క్రీన్ ఫైళ్లు మాత్రమే ఆఫ్‌లైన్‌లో లోడ్ అవుతాయి. లైవ్ నీరు, భూగర్భ జలాలు మరియు ఫిర్యాదుల డేటా కోసం ఇంటర్నెట్ అవసరం.'
                  : 'Note: Only the app interface shell is cached for faster loading. Live water data, groundwater records, sync, and complaints require an active internet/server connection.'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Voice status: English ({voiceAvailability.englishVoice ? 'Ready' : 'Not detected'}) · Telugu (
                {voiceAvailability.teluguVoice ? 'Ready' : 'Not installed on this device — text fallback active'})
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              className="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-extrabold hover:brightness-110 cursor-pointer"
            >
              {language === 'te' ? 'మూసివేయండి' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
