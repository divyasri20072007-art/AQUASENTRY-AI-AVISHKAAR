import React, { useState } from 'react';
import { Server, CheckCircle2 } from 'lucide-react';
import { getApiOrigin, setApiOrigin } from '../services/apiConfig';

/**
 * Allows Android / mobile testers to point the app to an emulator, LAN, or HTTPS FastAPI server
 * without rebuilding the APK. Leave blank on web to use same-origin /api.
 */
export const ServerConnectionCard: React.FC = () => {
  const [url, setUrl] = useState(getApiOrigin());
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setApiOrigin(url);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  };

  return (
    <form onSubmit={handleSave} className="glass-panel rounded-2xl p-5 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-sm flex items-center gap-2">
          <Server className="h-4 w-4 text-cyan-500" /> Backend Server Connection (Mobile / Advanced)
        </h3>
        {saved && (
          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300 font-bold">
            <CheckCircle2 className="h-3.5 w-3.5" /> Saved
          </span>
        )}
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Web uses default relative <code>/api</code> (leave blank). Android Emulator uses <code>http://10.0.2.2:8000</code>. Physical phone on Wi-Fi uses your PC LAN IP (e.g., <code>http://192.168.1.10:8000</code>) or your HTTPS backend URL.
      </p>
      <div className="flex flex-wrap gap-2">
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Leave blank for default, or https://api.example.com"
          className="flex-1 min-w-[220px] rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2"
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold cursor-pointer"
        >
          Save URL
        </button>
      </div>
    </form>
  );
};
