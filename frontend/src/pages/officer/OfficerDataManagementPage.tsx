import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Database, Grid3x3, History, Radio, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { v2Api } from '../../services/v2Api';
import { v3Api } from '../../services/v3Api';
import { PortalTabs, type PortalTabItem, usePortalTab } from '../../components/PortalTabs';
import { DistrictCoverageMatrix } from '../../components/DistrictCoverageMatrix';

const DATA_TABS: PortalTabItem[] = [
  { id: 'catalog', label: 'Central Dataset Registry', icon: Database },
  { id: 'coverage', label: '26-District Coverage Matrix', icon: Grid3x3, badge: '26/26' },
  { id: 'runs', label: 'Sync & Import History', icon: History },
];

const STATUS_BADGE: Record<string, string> = {
  AVAILABLE: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
  PARTIAL: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40',
  MISSING: 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/40',
};

export const OfficerDataManagementPage: React.FC = () => {
  const { activeTab, setActiveTab } = usePortalTab(DATA_TABS, 'catalog');
  const [registry, setRegistry] = useState<any>(null);
  const [runs, setRuns] = useState<any[]>([]);
  const [scheduler, setScheduler] = useState<any>(null);
  const [telecom, setTelecom] = useState<any>(null);
  const [selectedDs, setSelectedDs] = useState<any>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [syncing, setSyncing] = useState<string | null>(null);
  const [syncResult, setSyncResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setError(null);
    v2Api
      .getRegistry(statusFilter || undefined, moduleFilter || undefined)
      .then(setRegistry)
      .catch((e: any) => setError(e?.message || 'Unable to load central dataset registry.'));
  };

  const loadRuns = () => {
    v2Api.getIngestionRuns().then(setRuns).catch(() => setRuns([]));
  };

  useEffect(() => {
    if (activeTab === 'catalog') load();
    if (activeTab === 'runs') loadRuns();
  }, [activeTab, statusFilter, moduleFilter]);

  useEffect(() => {
    v3Api.getSchedulerStatus().then(setScheduler).catch(() => null);
    v3Api.getTelecomStatus().then(setTelecom).catch(() => null);
  }, []);

  // Optional WebSocket live notifications (/ws/sync)
  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/sync`;
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(wsUrl);
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => setWsConnected(false);
      ws.onerror = () => setWsConnected(false);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.event === 'sync_completed' || msg.event === 'registry_revalidated') {
            load();
            loadRuns();
          }
        } catch {}
      };
    } catch {
      setWsConnected(false);
    }
    return () => {
      try { ws?.close(); } catch {}
    };
  }, []);

  const handleSync = async (kind: 'open-meteo' | 'gdacs' | 'revalidate') => {
    setSyncing(kind);
    setSyncResult(null);
    try {
      const res =
        kind === 'open-meteo'
          ? await v2Api.syncOpenMeteo(6)
          : kind === 'gdacs'
          ? await v2Api.syncGdacs()
          : await v2Api.revalidateRegistry();
      const ok = ['SYNC_SUCCESS', 'SYNC_PARTIAL', 'VALIDATED'].includes(res.status);
      setSyncResult({
        ok,
        text:
          kind === 'revalidate'
            ? `Revalidation ${res.status}: ${res.datasets_checked} registry entries checked, ${res.rasters_indexed} rasters indexed.`
            : ok
            ? `${kind.toUpperCase()} sync ${res.status}: ${res.synced_rows ?? res.inserted_new ?? 0} row(s), latest obs ${res.latest_observation_date || '—'}.`
            : `${kind.toUpperCase()} sync FAILED honestly: ${res.error || 'Unknown error'}`,
      });
      load();
      loadRuns();
    } catch (e: any) {
      setSyncResult({ ok: false, text: `${kind.toUpperCase()} error: ${e?.message || 'Request failed'}` });
    } finally {
      setSyncing(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Officer Portal · Data Management</p>
            <h2 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
              <Database className="h-6 w-6 text-indigo-400" /> Central Dataset Registry & Live Sync
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#A7BACB]">
              Backed by <code>p2_dataset_registry</code> — live record counts, validation status, run history & honest sync outcomes.
            </p>
          </div>
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${wsConnected ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/40' : 'bg-slate-500/15 text-slate-400 border-slate-500/30'}`}>
            <Radio className="h-3 w-3" /> {wsConnected ? 'WS Live (/ws/sync)' : 'WS Standby'}
          </span>
        </div>
        <PortalTabs tabs={DATA_TABS} activeTab={activeTab} onChange={setActiveTab} ariaLabel="Data management sections" />
      </div>

      {/* Honest Scheduler & Telecom Status Strip */}
      {(scheduler || telecom) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
          <div className="rounded-xl p-3 bg-white/80 dark:bg-[#0D253A]/85 border border-slate-200 dark:border-cyan-900/40 flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-600 dark:text-[#A7BACB]">
              Sync Scheduler (Open-Meteo 6h · GDACS 24h)
            </span>
            <span className="font-mono font-bold text-cyan-600 dark:text-[#00C8E8]">
              {scheduler?.running ? 'RUNNING' : 'MANUAL MODE'}
            </span>
          </div>
          <div className="rounded-xl p-3 bg-white/80 dark:bg-[#0D253A]/85 border border-slate-200 dark:border-cyan-900/40 flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-600 dark:text-[#A7BACB]">
              SMS / Exotel Telugu Voice Alerts
            </span>
            <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
              {telecom?.exotel_voice?.status || 'NOT_CONFIGURED'}
            </span>
          </div>
        </div>
      )}

      {activeTab === 'coverage' && <DistrictCoverageMatrix />}

      {activeTab === 'runs' && (
        <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 overflow-x-auto">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-sm">Ingestion & Synchronization Run History</h3>
            <button onClick={loadRuns} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-[#102B40] cursor-pointer">
              <RefreshCw className="h-3 w-3" /> Refresh
            </button>
          </div>
          {runs.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No run history recorded yet.</p>
          ) : (
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-300 dark:border-slate-700 text-slate-500">
                  <th className="py-2 pr-3">Source File / Job</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Read / Inserted / Skip</th>
                  <th className="py-2 pr-3">Errors</th>
                  <th className="py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r, i) => (
                  <tr key={i} className="border-b border-slate-200/60 dark:border-slate-800 last:border-0">
                    <td className="py-2 pr-3">{r.source_file}</td>
                    <td className="py-2 pr-3 font-mono text-[10px] font-bold">{r.status}</td>
                    <td className="py-2 pr-3 font-mono">{r.rows_read} / {r.rows_inserted} / {r.rows_skipped}</td>
                    <td className="py-2 pr-3">{Array.isArray(r.validation_errors) ? r.validation_errors.length : (r.validation_errors ?? 0)}</td>
                    <td className="py-2 text-[10px] text-slate-500">{r.ran_at?.slice(0, 19).replace('T', ' ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'catalog' && (
        <div className="space-y-5">
          {error && (
            <div className="rounded-2xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" /> {error}
            </div>
          )}

          {syncResult && (
            <div className={`rounded-2xl border p-3.5 text-xs flex items-center gap-2 ${syncResult.ok ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'}`}>
              {syncResult.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
              <span>{syncResult.text}</span>
            </div>
          )}

          {registry && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
                <span className="text-slate-500">Active Datasets</span>
                <p className="text-2xl font-extrabold">{(registry.available_count || 0) + (registry.partial_count || 0)}</p>
              </div>
              <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-emerald-500/30">
                <span className="text-emerald-500 font-semibold">Available</span>
                <p className="text-2xl font-extrabold">{registry.available_count}</p>
              </div>
              <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-amber-500/30">
                <span className="text-amber-500 font-semibold">Partial</span>
                <p className="text-2xl font-extrabold">{registry.partial_count}</p>
              </div>
              <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-cyan-500/30">
                <span className="text-cyan-500 font-semibold">DB Rows Imported</span>
                <p className="text-2xl font-extrabold">{Number(registry.total_records_imported).toLocaleString()}</p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap gap-2.5">
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2 font-semibold">
                <option value="">All Statuses</option>
                <option value="AVAILABLE">AVAILABLE</option>
                <option value="PARTIAL">PARTIAL</option>
              </select>
              <select value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)} className="rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2 font-semibold">
                <option value="">All Modules</option>
                <option value="aquawater">AquaWater</option>
                <option value="aquaground">AquaGround</option>
                <option value="aquaagri">AquaAgri</option>
                <option value="common">Common Data</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={syncing !== null}
                onClick={() => handleSync('revalidate')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-3 py-2 font-bold hover:bg-emerald-500/30 cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Revalidate Registry
              </button>
              <button
                type="button"
                disabled={syncing !== null}
                onClick={() => handleSync('open-meteo')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/20 border border-cyan-500/40 px-3 py-2 font-bold hover:bg-cyan-500/30 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing === 'open-meteo' ? 'animate-spin' : ''}`} /> Sync Open-Meteo Forecast
              </button>
              <button
                type="button"
                disabled={syncing !== null}
                onClick={() => handleSync('gdacs')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 px-3 py-2 font-bold hover:bg-amber-500/30 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing === 'gdacs' ? 'animate-spin' : ''}`} /> Sync GDACS Alerts
              </button>
            </div>
          </div>

          <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-300 dark:border-slate-700 text-slate-500">
                  <th className="py-2 pr-3">Dataset Name</th>
                  <th className="py-2 pr-3">Module</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Rows in DB</th>
                  <th className="py-2 pr-3">Latest Obs</th>
                  <th className="py-2 pr-3">Sync Status</th>
                  <th className="py-2">Validation</th>
                </tr>
              </thead>
              <tbody>
                {(registry?.datasets || []).filter((d: any) => d.availability_status !== 'MISSING').map((d: any) => (
                  <tr
                    key={d.dataset_id}
                    onClick={() => setSelectedDs(d)}
                    className="border-b border-slate-200/60 dark:border-slate-800 last:border-0 hover:bg-cyan-500/5 cursor-pointer"
                  >
                    <td className="py-2 pr-3 font-semibold">{d.name}</td>
                    <td className="py-2 pr-3 capitalize">{d.module_association}</td>
                    <td className="py-2 pr-3">
                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${STATUS_BADGE[d.availability_status] || ''}`}>
                        {d.availability_status}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono font-bold">{Number(d.records_imported || 0).toLocaleString()}</td>
                    <td className="py-2 pr-3">{d.observation_date || '—'}</td>
                    <td className="py-2 pr-3 font-mono text-[10px]">
                      {d.sync_status}
                      {d.error_details && <span className="block text-rose-500 truncate max-w-[180px]" title={d.error_details}>{d.error_details}</span>}
                    </td>
                    <td className="py-2 text-[10px]">{d.validation_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selectedDs && (
            <div className="rounded-2xl p-5 bg-white/95 dark:bg-[#091F35] border border-cyan-500/40 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-sm">{selectedDs.name}</h4>
                <button onClick={() => setSelectedDs(null)} className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer" aria-label="Close details">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                <p><strong>Source:</strong> {selectedDs.source || '—'}</p>
                <p><strong>Folder:</strong> <code>{selectedDs.folder_name}</code></p>
                <p><strong>Files / Size:</strong> {selectedDs.data_file_count ?? 0} files · {selectedDs.size_mb ?? 0} MB</p>
                <p><strong>Last Sync:</strong> {selectedDs.last_sync_at ? selectedDs.last_sync_at.slice(0, 19).replace('T', ' ') : '—'}</p>
                <p><strong>Next Sync:</strong> {selectedDs.next_sync_at ? selectedDs.next_sync_at.slice(0, 19).replace('T', ' ') : 'Manual'}</p>
                <p><strong>Latest Obs:</strong> {selectedDs.observation_date || '—'}</p>
              </div>
              {selectedDs.source_url && <p className="text-[11px] break-all"><strong>URL:</strong> {selectedDs.source_url}</p>}
              {selectedDs.notes && <p className="text-[11px] text-slate-500">{selectedDs.notes}</p>}
              {selectedDs.error_details && <p className="text-[11px] text-rose-500"><strong>Error:</strong> {selectedDs.error_details}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
