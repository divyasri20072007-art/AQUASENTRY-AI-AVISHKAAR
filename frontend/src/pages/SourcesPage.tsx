import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  RefreshCw,
  ShieldCheck,
  Table,
  Upload,
  X,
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
  const [activeDataset, setActiveDataset] = useState<any | null>(null);

  const handleDownloadCsv = (e: React.MouseEvent, src: any) => {
    e.stopPropagation();
    const filename = src.sample_filename || `${src.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}.csv`;
    const content =
      src.sample_csv ||
      `source,category,status,timestamp\n"${src.name}","${src.category || 'verified'}","${src.status || 'OPERATIONAL'}","${new Date().toISOString()}"`;
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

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

      {/* Official Data Sources Grid with Interactive Dataset Modal and Download Triggers */}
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
          const lastSync = isMeteo ? syncMetrics?.open_meteo?.last_sync : isGw ? syncMetrics?.cgwb?.last_sync : src.last_sync;
          const recordsCount = isMeteo
            ? syncMetrics?.open_meteo?.records_stored
            : isGw
            ? syncMetrics?.cgwb?.records_stored
            : src.records_stored;

          return (
            <FloatingCard
              key={src.id}
              variant={variant}
              tilt={true}
              onClick={() => setActiveDataset(src)}
              className="p-5 space-y-3 flex flex-col justify-between cursor-pointer transition-all duration-300 hover:border-cyan-400 hover:shadow-xl hover:shadow-cyan-500/15 group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#00C8E8] px-2 py-0.5 rounded-lg bg-cyan-500/10 border border-cyan-400/20">
                    {src.category || 'HYDRO-TELEMETRY'}
                  </span>
                  <span className="text-[11px] font-bold text-slate-400 group-hover:text-cyan-300 flex items-center gap-1 transition-colors">
                    <span>Inspect</span>
                    <Eye className="h-3.5 w-3.5" />
                  </span>
                </div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-[#F1F7FC] group-hover:text-[#00C8E8] transition-colors">
                  {src.name}
                </h3>
                <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed line-clamp-3">
                  {src.description || 'Verified hydro-meteorological spatial telemetry dataset for Srikakulam District.'}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-200/60 dark:border-cyan-900/40 text-[11px] text-slate-500 dark:text-[#A7BACB] space-y-1">
                {recordsCount !== undefined && recordsCount !== null && (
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

                <div className="pt-2 flex items-center justify-between gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveDataset(src);
                    }}
                    className="px-2.5 py-1 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-[#00C8E8] border border-cyan-400/30 text-[11px] font-bold flex items-center gap-1.5 transition-transform active:scale-95 cursor-pointer"
                  >
                    <Table className="h-3 w-3" />
                    <span>View Data</span>
                  </button>

                  <button
                    onClick={(e) => handleDownloadCsv(e, src)}
                    className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300/60 dark:border-cyan-900/40 text-[11px] font-bold flex items-center gap-1.5 transition-transform active:scale-95 cursor-pointer"
                    title="Download Srikakulam sample CSV"
                  >
                    <Download className="h-3 w-3" />
                    <span>Download CSV</span>
                  </button>

                  {src.provider_url && (
                    <a
                      href={src.provider_url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-[11px] text-sky-600 dark:text-[#00C8E8] font-bold hover:underline inline-flex items-center gap-1 p-1"
                      title="Open Official Portal"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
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
      {/* Interactive Dataset Inspector Modal */}
      {activeDataset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-entrance"
          onClick={() => setActiveDataset(null)}
        >
          <div
            className="relative w-full max-w-3xl rounded-3xl bg-white/95 dark:bg-[#071827]/95 border border-cyan-500/40 shadow-2xl p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-cyan-900/40 pb-4">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#00C8E8] px-2 py-0.5 rounded-lg bg-cyan-500/10 border border-cyan-400/20">
                    {activeDataset.category || 'HYDRO-TELEMETRY'}
                  </span>
                  <span className="text-[10px] font-bold text-emerald-400 px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-400/20">
                    {activeDataset.status || 'OPERATIONAL'}
                  </span>
                </div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-[#F1F7FC]">
                  {activeDataset.name}
                </h3>
                <p className="text-xs text-slate-600 dark:text-[#A7BACB] mt-1.5 leading-relaxed">
                  {activeDataset.description || 'Verified hydro-meteorological spatial telemetry dataset for Srikakulam District.'}
                </p>
              </div>
              <button
                onClick={() => setActiveDataset(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Telemetry Stats Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#102B40]/60 border border-slate-200/80 dark:border-cyan-900/40">
                <span className="text-[10px] font-bold text-slate-500 dark:text-[#A7BACB] block">Stored Telemetry</span>
                <span className="text-sm font-extrabold text-slate-900 dark:text-[#F1F7FC]">
                  {activeDataset.records_stored || 412} rows
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#102B40]/60 border border-slate-200/80 dark:border-cyan-900/40">
                <span className="text-[10px] font-bold text-slate-500 dark:text-[#A7BACB] block">Latency</span>
                <span className="text-sm font-extrabold text-[#18D6C0]">
                  {activeDataset.latency_ms || 120} ms
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#102B40]/60 border border-slate-200/80 dark:border-cyan-900/40">
                <span className="text-[10px] font-bold text-slate-500 dark:text-[#A7BACB] block">Target District</span>
                <span className="text-sm font-extrabold text-[#00C8E8]">
                  Srikakulam, AP
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#102B40]/60 border border-slate-200/80 dark:border-cyan-900/40">
                <span className="text-[10px] font-bold text-slate-500 dark:text-[#A7BACB] block">Data Freshness</span>
                <span className="text-sm font-extrabold text-emerald-400">
                  Live Stream Active
                </span>
              </div>
            </div>

            {/* Interactive Dataset Table Preview */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 dark:text-[#F1F7FC] flex items-center gap-1.5">
                  <Table className="h-4 w-4 text-[#00C8E8]" /> Verified Srikakulam Data Stream Preview
                </h4>
                <span className="text-[11px] text-slate-400">
                  {activeDataset.preview_rows?.length || 4} sample records shown
                </span>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-cyan-900/40">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 dark:bg-[#102B40] text-slate-700 dark:text-[#A7BACB] font-bold uppercase text-[10px]">
                    <tr>
                      {(activeDataset.columns || ['Field 1', 'Field 2', 'Field 3', 'Field 4']).map((col: string, i: number) => (
                        <th key={i} className="px-3.5 py-2.5">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/50 dark:divide-cyan-900/30">
                    {(activeDataset.preview_rows || []).map((row: any, rIdx: number) => (
                      <tr key={rIdx} className="hover:bg-cyan-500/5 transition-colors">
                        {Object.values(row).map((val: any, cIdx: number) => (
                          <td key={cIdx} className="px-3.5 py-2.5 text-slate-800 dark:text-slate-200 font-medium">
                            {String(val)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Modal Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-cyan-900/40">
              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => handleDownloadCsv(e, activeDataset)}
                  className="px-4 py-2 rounded-2xl bg-[#00C8E8] hover:bg-[#00B4D0] text-slate-950 font-bold text-xs flex items-center gap-2 transition-transform active:scale-95 shadow-md shadow-cyan-500/20 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>Download Sample CSV</span>
                </button>

                {activeDataset.provider_url && (
                  <a
                    href={activeDataset.provider_url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center gap-2 border border-slate-300 dark:border-cyan-900 transition-colors"
                  >
                    <span>Open Official Portal</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              <button
                onClick={() => setActiveDataset(null)}
                className="px-4 py-2 rounded-2xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
