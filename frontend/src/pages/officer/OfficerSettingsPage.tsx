import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Settings, ShieldPlus, Users } from 'lucide-react';
import { portalApi } from '../../services/portalApi';
import { PortalTabs, type PortalTabItem, usePortalTab } from '../../components/PortalTabs';
import { ServerConnectionCard } from '../../components/ServerConnectionCard';
import { AboutPage } from '../AboutPage';

const SETTINGS_TABS: PortalTabItem[] = [
  { id: 'config', label: 'Users & Configuration', icon: Settings },
  { id: 'about', label: 'About AquaSentry AI', icon: Info },
];

export const OfficerSettingsPage: React.FC = () => {
  const { activeTab, setActiveTab } = usePortalTab(SETTINGS_TABS, 'config');
  const [users, setUsers] = useState<any[]>([]);
  const [settings, setSettings] = useState<any[]>([]);
  const [savedMsg, setSavedMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  // Provision authorised account form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'officer' | 'citizen'>('officer');
  const [creating, setCreating] = useState(false);

  const loadAll = () => {
    portalApi.listUsers().then(setUsers).catch(() => setUsers([]));
    portalApi.getSettings().then(setSettings).catch(() => setSettings([]));
  };

  useEffect(() => {
    if (activeTab !== 'config') return;
    loadAll();
  }, [activeTab]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg('');
    setErrMsg('');
    setCreating(true);
    try {
      await portalApi.createUser({
        full_name: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        role: newRole,
      });
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setSavedMsg(`Created authorised ${newRole} account successfully.`);
      loadAll();
    } catch (err: any) {
      setErrMsg(err?.message || 'Unable to create account.');
    } finally {
      setCreating(false);
    }
  };

  const toggleVoice = async () => {
    setErrMsg('');
    try {
      await portalApi.saveSetting(
        'voice_assistant_enabled',
        { enabled: true },
        'Browser SpeechSynthesis voice guidance enabled'
      );
      setSavedMsg('System setting saved to database.');
      setTimeout(() => setSavedMsg(''), 3000);
      portalApi.getSettings().then(setSettings).catch(() => {});
    } catch (err: any) {
      setErrMsg(err?.message || 'Unable to save setting.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-cyan-400">
            Officer Portal · Settings / Admin
          </p>
          <h2 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <Settings className="h-6 w-6 text-cyan-500" /> Settings, User Management & Platform Info
          </h2>
        </div>
        <PortalTabs tabs={SETTINGS_TABS} activeTab={activeTab} onChange={setActiveTab} ariaLabel="Settings sections" />
      </div>

      {activeTab === 'about' && <AboutPage />}

      {activeTab === 'config' && (
        <div className="space-y-6">
          {savedMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> {savedMsg}
            </div>
          )}
          {errMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" /> {errMsg}
            </div>
          )}

          {/* Provision Authorised Account */}
          <form onSubmit={handleCreateUser} className="glass-panel rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <ShieldPlus className="h-4 w-4 text-cyan-500" /> Provision Authorised Account
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Only signed-in officers can create new officer accounts. All roles are enforced server-side.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Full Name"
                className="rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2"
              />
              <input
                required
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="official@email.gov.in"
                className="rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2"
              />
              <input
                required
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Password (min 6)"
                className="rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as 'officer' | 'citizen')}
                className="rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2"
              >
                <option value="officer">Authorised Officer</option>
                <option value="citizen">Citizen</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-extrabold cursor-pointer disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Account'}
            </button>
          </form>

          <div className="glass-panel rounded-2xl p-5 overflow-x-auto">
            <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
              <Users className="h-4 w-4 text-sky-500" /> Registered Portal Users ({users.length})
            </h3>
            {users.length === 0 ? (
              <p className="text-xs text-slate-500">No users registered yet.</p>
            ) : (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-300 dark:border-slate-700 text-slate-500">
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2">Lang</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-b border-slate-200/60 dark:border-slate-800 last:border-0">
                      <td className="py-2 pr-3 font-semibold">{u.full_name}</td>
                      <td className="py-2 pr-3">{u.email}</td>
                      <td className="py-2 pr-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          u.role === 'officer' || u.role === 'admin'
                            ? 'bg-sky-500/20 text-sky-700 dark:text-sky-300'
                            : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        }`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="py-2 uppercase">{u.language}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="glass-panel rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="font-bold text-sm">System Configuration</h3>
            {settings.map((s) => (
              <div key={s.key} className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40] flex flex-wrap justify-between gap-2">
                <div>
                  <p className="font-mono font-bold">{s.key}</p>
                  <p className="text-[11px] text-slate-500">{s.description}</p>
                </div>
                <code className="text-[10px] bg-slate-200 dark:bg-slate-900 px-2 py-1 rounded-lg">{JSON.stringify(s.value_json)}</code>
              </div>
            ))}
            <button onClick={toggleVoice} className="px-4 py-2 rounded-xl bg-cyan-500/20 border border-cyan-500/40 font-bold cursor-pointer">
              Save Default System Settings to Database
            </button>
          </div>

          <ServerConnectionCard />
        </div>
      )}
    </div>
  );
};
