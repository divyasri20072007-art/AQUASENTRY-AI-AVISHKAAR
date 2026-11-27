import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { api } from '../services/api';
import { useVillage } from '../hooks/useVillageContext';
import { WATER_IMAGES } from '../constants/waterImages';
import { FloatingCard } from '../components/animations/FloatingCard';
import { FloatingText } from '../components/animations/FloatingText';
import { GlowButton } from '../components/animations/GlowButton';
import { DataPipelineVisual } from '../components/visuals/DataPipelineVisual';

export const SourcesPage: React.FC = () => {
  const { selectedVillageId, selectedVillage } = useVillage();
  const [info, setInfo] = useState<any>(null);
  const [datasetType, setDatasetType] = useState<'groundwater' | 'rainfall' | 'demand_supply'>('groundwater');
  const [dataSource, setDataSource] = useState('CGWB / India-WRIS CSV Import');
  const [provenanceType, setProvenanceType] = useState('official_observation');
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [probeResults, setProbeResults] = useState<any>(null);
  const [probing, setProbing] = useState(false);

  const loadSources = useCallback(async () => {
    try {
      const res = await api.getDataSources();
      setInfo(res);
    } catch (e: any) {
      setError(e.message || 'Failed to load source metrics');
    }
  }, []);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  const handleProbeApis = async () => {
    setProbing(true);
    setError(null);
    try {
      const res = await api.testExternalApis();
      setProbeResults(res);
    } catch (err: any) {
      setError(err.message || 'API connection probe failed');
    } finally {
      setProbing(false);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVillageId || !file) return;
    setError(null);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append('village_id', String(selectedVillageId));
      fd.append('dataset_type', datasetType);
      fd.append('data_source', dataSource);
      fd.append('provenance_type', provenanceType);
      fd.append('file', file);
      const res = await api.importCsv(fd);
      setResult(res);
      await loadSources();
    } catch (err: any) {
      setError(err.message || 'CSV import failed');
    }
  };

  const syncMetrics = info?.sync_metrics;
  const historyList = info?.import_history || [];

  return (
    <div className="space-y-6 pb-12">
      {/* Floating Header Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-cyan-900/40 p-6 sm:p-8 shadow-2xl transition-all duration-300 hover:border-cyan-400/50">
        <div className="absolute inset-0 z-0">
          <img
            src={WATER_IMAGES.ripplesDroplet}
            alt="Data sources ripples"
            className="w-full h-full object-cover object-center filter saturate-110 animate-image-float"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900/95 via-slate-900/85 to-[#071827]/80 dark:from-[#071827]/98 dark:via-[#091F35]/92 dark:to-[#071827]/85 backdrop-blur-[2px]" />
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 text-white">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00C8E8]/20 text-[#00C8E8] text-xs font-bold border border-cyan-400/30 animate-badge-bob">
              <Database className="h-3.5 w-3.5" />
              <span>DATA PROVENANCE &amp; API CATALOG</span>
            </div>
            <FloatingText as="h2" gradient="cyan-teal" className="text-2xl sm:text-3xl font-extrabold">
              Data Sources &amp; CSV Import
            </FloatingText>
            <p className="text-xs sm:text-sm text-slate-300 dark:text-[#A7BACB] leading-relaxed">
              AquaSentry connects to verified meteorological APIs and official national water portals. When external APIs
              are unreachable or offline, strict CSV import auditing serves as the transparent fallback.
            </p>
          </div>

          <GlowButton
            variant="primary"
            size="sm"
            onClick={handleProbeApis}
            loading={probing}
            icon={<RefreshCw className={`h-3.5 w-3.5 ${probing ? 'animate-spin' : ''}`} />}
          >
            {probing ? 'Probing Connections...' : 'Probe Live API Connections'}
          </GlowButton>
        </div>
      </div>

      {/* Real-time Ingestion Stream Topology Visual */}
      <DataPipelineVisual />

      {/* Live Probe Results Banner */}
      {probeResults && (
        <FloatingCard variant="float-1" tilt={true} className="p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#00C8E8]" /> Live Endpoint Diagnostic Verification
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-400/20">
              Tested Just Now
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {Object.entries(probeResults).map(([key, item]: [string, any]) => (
              <div
                key={key}
                className="p-3.5 rounded-2xl bg-white/60 dark:bg-[#071827]/80 border border-slate-200/80 dark:border-cyan-900/40 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="text-slate-900 dark:text-[#F1F7FC]">{item.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] ${
                      item.accessible
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-400/30'
                        : 'bg-rose-500/20 text-rose-400 border border-rose-400/30'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                {item.latency_ms && (
                  <p className="text-slate-500 dark:text-[#A7BACB] text-[11px]">Latency: {item.latency_ms} ms</p>
                )}
                {item.note && <p className="text-slate-500 dark:text-[#A7BACB] text-[11px]">{item.note}</p>}
                {item.error && <p className="text-rose-500 text-[11px]">{item.error}</p>}
              </div>
            ))}
          </div>
        </FloatingCard>
      )}

      {/* Official Data Sources Grid with Independent Floating Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {(info?.sources || []).map((src: any, idx: number) => {
          const variants: Array<'float-1' | 'float-2' | 'float-3' | 'float-4'> = [
            'float-1',
            'float-2',
            'float-3',
            'float-4',
          ];
          const variant = variants[idx % variants.length];

          const isMeteo = src.category === 'weather';
          const isGw = src.category === 'groundwater';
          const lastSync = isMeteo ? syncMetrics?.open_meteo?.last_sync : isGw ? syncMetrics?.cgwb?.last_sync : null;
          const recordsCount = isMeteo
            ? syncMetrics?.open_meteo?.records_stored
            : isGw
            ? syncMetrics?.cgwb?.records_stored
            : null;

          return (
            <FloatingCard key={src.id} variant={variant} tilt={true} className="p-5 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#00C8E8] px-2 py-0.5 rounded-lg bg-cyan-500/10 border border-cyan-400/20">
                    {src.category}
                  </span>
                  {src.provider_url && (
                    <a
                      href={src.provider_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-sky-600 dark:text-[#00C8E8] font-bold hover:underline inline-flex items-center gap-1"
                    >
                      <span>Portal</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-[#F1F7FC]">{src.name}</h3>
                <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">{src.description}</p>
              </div>

              <div className="pt-2 border-t border-slate-200/60 dark:border-cyan-900/40 text-[11px] text-slate-500 dark:text-[#A7BACB] space-y-0.5">
                {recordsCount !== null && (
                  <div className="flex justify-between">
                    <span>Verified Records in DB:</span>
                    <span className="font-bold text-slate-900 dark:text-[#F1F7FC]">{recordsCount} rows</span>
                  </div>
                )}
                {lastSync && (
                  <div className="flex justify-between">
                    <span>Last Ingestion:</span>
                    <span className="text-[#18D6C0] font-medium">{new Date(lastSync).toLocaleDateString()}</span>
                  </div>
                )}
              </div>
            </FloatingCard>
          );
        })}
      </div>

      {/* CSV Import & Audit Form (Float 1) */}
      <FloatingCard variant="float-1" tilt={true} className="p-6 sm:p-8 space-y-4">
        <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
          <Upload className="h-4 w-4 text-[#00C8E8]" /> Import Verified Offline CSV File
        </h3>
        <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">
          Import groundwater, rainfall, or consumption profiles for <strong>{selectedVillage?.name || 'this village'}</strong>.
        </p>

        <form onSubmit={handleImport} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                Dataset Type
              </label>
              <select
                value={datasetType}
                onChange={(e) => setDatasetType(e.target.value as any)}
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
              >
                <option value="groundwater">Groundwater Observations (m bgl)</option>
                <option value="rainfall">Rainfall Observations (mm)</option>
                <option value="demand_supply">Village Water Profile (Supply/Demand)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                Provenance Level
              </label>
              <select
                value={provenanceType}
                onChange={(e) => setProvenanceType(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
              >
                <option value="official_observation">Verified Official Department Dataset</option>
                <option value="user_entered">Local Gram Panchayat Field Reading</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                Data Source Attribution
              </label>
              <input
                type="text"
                required
                value={dataSource}
                onChange={(e) => setDataSource(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs focus:ring-2 focus:ring-[#00C8E8]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
              Select CSV File
            </label>
            <input
              type="file"
              accept=".csv,text/csv"
              required
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-cyan-600 file:text-white file:text-xs file:font-bold file:cursor-pointer"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 p-3 text-xs text-rose-800 dark:text-rose-200 animate-bounce">
              {error}
            </div>
          )}

          {result && (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-900 dark:text-emerald-200 space-y-1 animate-entrance">
              <p className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Import Batch Audit Completed:
              </p>
              <p>
                Rows Inserted: <strong>{result.rows_inserted}</strong> · Duplicates Skipped:{' '}
                <strong>{result.rows_skipped_duplicate}</strong> · Rejected: <strong>{result.rows_rejected}</strong>
              </p>
            </div>
          )}

          <GlowButton type="submit" variant="primary" size="md" icon={<Upload className="h-4 w-4" />}>
            Upload and Verify CSV Dataset
          </GlowButton>
        </form>
      </FloatingCard>

      {/* CSV Import History Audit Log Table */}
      {historyList.length > 0 && (
        <FloatingCard variant="float-2" tilt={false} className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-[#18D6C0]" /> CSV Ingestion Audit History
            </h3>
            <span className="text-xs text-slate-500 dark:text-[#A7BACB]">
              {historyList.length} Ingestion Logs
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100/80 dark:bg-[#102B40] text-slate-700 dark:text-[#A7BACB] uppercase font-bold text-[10px]">
                <tr>
                  <th className="px-3 py-2.5 rounded-l-xl">File Name</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Source</th>
                  <th className="px-3 py-2.5 text-center">Inserted</th>
                  <th className="px-3 py-2.5 text-center">Duplicates</th>
                  <th className="px-3 py-2.5 text-center">Rejected</th>
                  <th className="px-3 py-2.5 rounded-r-xl">Imported At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-cyan-900/30">
                {historyList.map((h: any) => (
                  <tr key={h.id} className="hover:bg-cyan-500/5 transition-colors">
                    <td className="px-3 py-2.5 font-bold text-slate-900 dark:text-[#F1F7FC]">{h.filename}</td>
                    <td className="px-3 py-2.5 capitalize">{h.dataset_type.replace('_', ' ')}</td>
                    <td className="px-3 py-2.5 text-slate-500 dark:text-[#A7BACB]">{h.data_source}</td>
                    <td className="px-3 py-2.5 text-center font-bold text-emerald-500">{h.rows_inserted}</td>
                    <td className="px-3 py-2.5 text-center text-slate-400">{h.rows_skipped_duplicate}</td>
                    <td className="px-3 py-2.5 text-center text-rose-500">{h.rows_rejected}</td>
                    <td className="px-3 py-2.5 text-slate-500 dark:text-[#A7BACB]">
                      {new Date(h.imported_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </FloatingCard>
      )}
    </div>
  );
};
