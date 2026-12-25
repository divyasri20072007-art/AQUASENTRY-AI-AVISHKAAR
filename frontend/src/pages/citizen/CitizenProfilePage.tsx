import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, LogIn, LogOut, User, UserPlus } from 'lucide-react';
import { usePortal } from '../../hooks/usePortalContext';
import { useVillage } from '../../hooks/useVillageContext';
import { getT } from '../../i18n/translations';
import { portalApi } from '../../services/portalApi';
import { ServerConnectionCard } from '../../components/ServerConnectionCard';

export const CitizenProfilePage: React.FC = () => {
  const { profile, updateProfile, language, setLanguage, authToken, authUser, loginSession, logoutSession } = usePortal();
  const { villages, selectedVillageId, selectVillage } = useVillage();
  const navigate = useNavigate();
  const t = getT(language);

  const [tab, setTab] = useState<'login' | 'register' | 'prefs'>(authToken ? 'prefs' : 'login');
  const [fullName, setFullName] = useState(profile.fullName === 'Guest Citizen' ? '' : profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [email, setEmail] = useState(profile.email);
  const [password, setPassword] = useState('');
  const [smsAlerts, setSmsAlerts] = useState(profile.smsAlerts);
  const [emailAlerts, setEmailAlerts] = useState(profile.emailAlerts);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!email.trim() || !password) {
      return setMsg({ ok: false, text: language === 'te' ? 'ఈమెయిల్ మరియు పాస్‌వర్డ్ నమోదు చేయండి.' : 'Enter both email and password.' });
    }
    setBusy(true);
    try {
      const res = await portalApi.login(email.trim(), password, 'citizen');
      loginSession(res.token, res.user);
      setPassword('');
      setTab('prefs');
      setMsg({ ok: true, text: `${t.signedInAs}: ${res.user.full_name}` });
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Login failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (fullName.trim().length < 2 || !email.trim() || password.length < 6) {
      return setMsg({
        ok: false,
        text: language === 'te'
          ? 'పేరు, ఈమెయిల్ మరియు కనీసం 6 అక్షరాల పాస్‌వర్డ్ నమోదు చేయండి.'
          : 'Enter full name, valid email, and password (min 6 characters).',
      });
    }
    setBusy(true);
    try {
      const res = await portalApi.register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        role: 'citizen',
        village_id: selectedVillageId ?? undefined,
        phone: phone.trim() || undefined,
        language,
      });
      loginSession(res.token, res.user);
      setPassword('');
      setTab('prefs');
      setMsg({ ok: true, text: `${t.signedInAs}: ${res.user.full_name}` });
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Registration failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSavePrefs = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ fullName: fullName || profile.fullName, phone, email, language, smsAlerts, emailAlerts });
    setMsg({ ok: true, text: t.prefsSaved });
  };

  const handleLogout = async () => {
    await logoutSession();
    navigate('/', { replace: true });
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-[#00C8E8]">{t.citizenPortal}</p>
        <h2 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
          <User className="h-6 w-6 text-cyan-500" /> {t.profileTitle}
        </h2>
        <p className="text-xs text-slate-500 dark:text-[#A7BACB]">{t.profileSubtitle}</p>
      </div>

      {authToken && (
        <div className="rounded-2xl p-4 bg-emerald-500/15 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>
            <strong>{t.signedInAs}:</strong> {authUser?.full_name || profile.fullName} ({authUser?.email || profile.email})
          </span>
          <button onClick={handleLogout} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-bold cursor-pointer">
            <LogOut className="h-3.5 w-3.5" /> {t.logout}
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 text-xs font-bold">
        <button onClick={() => setTab('login')} className={`px-4 py-2 rounded-xl border cursor-pointer inline-flex items-center gap-1.5 ${tab === 'login' ? 'bg-cyan-500/20 border-cyan-500 text-cyan-700 dark:text-[#00C8E8]' : 'bg-white/70 dark:bg-[#0D253A] border-slate-300 dark:border-cyan-900/50'}`}>
          <LogIn className="h-3.5 w-3.5" /> {t.tabLogin}
        </button>
        <button onClick={() => setTab('register')} className={`px-4 py-2 rounded-xl border cursor-pointer inline-flex items-center gap-1.5 ${tab === 'register' ? 'bg-cyan-500/20 border-cyan-500 text-cyan-700 dark:text-[#00C8E8]' : 'bg-white/70 dark:bg-[#0D253A] border-slate-300 dark:border-cyan-900/50'}`}>
          <UserPlus className="h-3.5 w-3.5" /> {t.tabRegister}
        </button>
        <button onClick={() => setTab('prefs')} className={`px-4 py-2 rounded-xl border cursor-pointer inline-flex items-center gap-1.5 ${tab === 'prefs' ? 'bg-cyan-500/20 border-cyan-500 text-cyan-700 dark:text-[#00C8E8]' : 'bg-white/70 dark:bg-[#0D253A] border-slate-300 dark:border-cyan-900/50'}`}>
          <User className="h-3.5 w-3.5" /> {t.tabPrefs}
        </button>
      </div>

      {msg && (
        <div className={`p-3 rounded-xl text-xs flex items-center gap-2 font-semibold ${msg.ok ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300' : 'bg-rose-500/15 border border-rose-500/40 text-rose-700 dark:text-rose-300'}`}>
          {msg.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
          <span>{msg.text}</span>
        </div>
      )}

      {tab === 'login' && (
        <form onSubmit={handleLogin} className="rounded-2xl p-6 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 space-y-4 text-xs">
          <div>
            <label className="font-semibold block mb-1">{t.emailLbl} *</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2.5" placeholder="farmer@example.com" />
          </div>
          <div>
            <label className="font-semibold block mb-1">{t.passwordLbl} *</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2.5" placeholder="••••••" />
          </div>
          <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-extrabold cursor-pointer disabled:opacity-50">
            {t.loginBtn}
          </button>
        </form>
      )}

      {tab === 'register' && (
        <form onSubmit={handleRegister} className="rounded-2xl p-6 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 space-y-4 text-xs">
          <div>
            <label className="font-semibold block mb-1">{t.fullName} *</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2.5" placeholder={language === 'te' ? 'ఉదా: రమేష్ రావు' : 'e.g., Ramesh Rao'} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold block mb-1">{t.emailLbl} *</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2.5" />
            </div>
            <div>
              <label className="font-semibold block mb-1">{t.phoneLbl}</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2.5" />
            </div>
          </div>
          <div>
            <label className="font-semibold block mb-1">{t.passwordLbl} * (min 6)</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2.5" />
          </div>
          <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-extrabold cursor-pointer disabled:opacity-50">
            {t.registerBtn}
          </button>
        </form>
      )}

      {tab === 'prefs' && (
        <form onSubmit={handleSavePrefs} className="rounded-2xl p-6 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 space-y-4 text-xs">
          <div>
            <label className="font-semibold block mb-1">{t.defaultVillage}</label>
            <select value={selectedVillageId ?? ''} onChange={(e) => selectVillage(Number(e.target.value))} className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2">
              {villages.filter((v) => !v.is_demo_scenario).map((v) => (
                <option key={v.id} value={v.id}>{v.name} ({v.location.district})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-semibold block mb-1">{t.prefLang}</label>
            <select value={language} onChange={(e) => setLanguage(e.target.value as 'en' | 'te')} className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2">
              <option value="en">English</option>
              <option value="te">తెలుగు (Telugu)</option>
            </select>
          </div>
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={smsAlerts} onChange={(e) => setSmsAlerts(e.target.checked)} />
              <span>{t.smsAlerts}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={emailAlerts} onChange={(e) => setEmailAlerts(e.target.checked)} />
              <span>{t.emailAlerts}</span>
            </label>
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-extrabold cursor-pointer">
            {t.savePrefs}
          </button>
        </form>
      )}

      {tab === 'prefs' && <ServerConnectionCard />}
    </div>
  );
};
