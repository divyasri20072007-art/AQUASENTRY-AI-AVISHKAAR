import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Database,
  Droplets,
  ExternalLink,
  PlusCircle,
  Upload,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';
import { useVillage } from '../hooks/useVillageContext';
import { useTheme } from '../hooks/useThemeContext';
import { ProvenanceBadge } from '../components/RiskBadge';
import { GroundwaterResponse } from '../types/api';
import { WATER_IMAGES } from '../constants/waterImages';
import { FloatingCard } from '../components/animations/FloatingCard';
import { FloatingText } from '../components/animations/FloatingText';
import { GlowButton } from '../components/animations/GlowButton';
import { GroundwaterAquiferVisual } from '../components/visuals/GroundwaterAquiferVisual';
import { WellRippleVisual } from '../components/visuals/WellRippleVisual';

export const GroundwaterPage: React.FC = () => {
  const { selectedVillageId, selectedVillage } = useVillage();
  const { isDark } = useTheme();
  const [gw, setGw] = useState<GroundwaterResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Manual measurement form
  const [wellId, setWellId] = useState('SKL-WELL-01');
  const [levelMbgl, setLevelMbgl] = useState('6.4');
  const [obsDate, setObsDate] = useState(new Date().toISOString().slice(0, 10));
  const [dataSource, setDataSource] = useState('Gram Panchayat Manual Tape Measurement');
  const [provenanceType, setProvenanceType] = useState<'user_entered' | 'official_observation'>('user_entered');
  const [notes, setNotes] = useState('');

  // CSV upload
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvSource, setCsvSource] = useState('CGWB / India-WRIS CSV Export');

  const loadGroundwater = useCallback(async () => {
    if (!selectedVillageId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getGroundwater(selectedVillageId);
      setGw(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load groundwater records');
    } finally {
      setLoading(false);
    }
  }, [selectedVillageId]);

  useEffect(() => {
    loadGroundwater();
  }, [loadGroundwater]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVillageId) return;
    setError(null);
    setSuccessMsg(null);
    try {
      await api.addGroundwaterMeasurement({
        village_id: selectedVillageId,
        well_id: wellId,
        water_level_mbgl: Number(levelMbgl),
        observation_date: obsDate,
        data_source: dataSource,
        provenance_type: provenanceType,
        is_simulated: false,
        notes: notes || null,
      });
      setSuccessMsg('Groundwater observation successfully recorded in m bgl.');
      await loadGroundwater();
    } catch (err: any) {
      setError(err.message || 'Failed to save measurement');
    }
  };

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVillageId || !csvFile) return;
    setError(null);
    setSuccessMsg(null);
    try {
      const fd = new FormData();
      fd.append('village_id', String(selectedVillageId));
      fd.append('dataset_type', 'groundwater');
      fd.append('data_source', csvSource);
      fd.append('provenance_type', 'official_observation');
      fd.append('file', csvFile);
      const res = await api.importCsv(fd);
      setSuccessMsg(
        `Groundwater CSV successfully validated: ${res.rows_inserted} inserted, ${res.rows_skipped_duplicate} duplicates skipped, ${res.rows_rejected} rejected.`
      );
      await loadGroundwater();
    } catch (err: any) {
      setError(err.message || 'CSV import failed');
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Floating Header Banner with Real Aquifer Imagery */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-cyan-900/40 p-6 sm:p-8 shadow-2xl transition-all duration-300 hover:border-cyan-400/50">
        <div className="absolute inset-0 z-0">
          <img
            src={WATER_IMAGES.groundwaterAquifer}
            alt="Groundwater aquifer springs"
            className="w-full h-full object-cover object-center filter saturate-110 animate-image-float"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900/95 via-slate-900/85 to-[#071827]/80 dark:from-[#071827]/98 dark:via-[#091F35]/92 dark:to-[#071827]/85 backdrop-blur-[2px]" />
        </div>

        <div className="relative z-10 max-w-3xl space-y-2 text-white">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00C8E8]/20 text-[#00C8E8] text-xs font-bold border border-cyan-400/30 animate-badge-bob">
            <Droplets className="h-3.5 w-3.5" />
            <span>GROUNDWATER AQUIFER MONITORING</span>
          </div>
          <FloatingText as="h2" gradient="cyan-teal" className="text-2xl sm:text-3xl font-extrabold">
            Groundwater Depth Monitoring (m bgl)
          </FloatingText>
          <p className="text-xs sm:text-sm text-slate-300 dark:text-[#A7BACB] leading-relaxed">
            Tracks physical groundwater depths in metres below ground level (m bgl) with well identifier, observation
            date, and data source. Missing observations are kept transparently unobserved rather than replaced with
            weather simulations.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-300 dark:border-rose-900/60 bg-rose-50/90 dark:bg-rose-950/40 p-4 text-xs sm:text-sm text-rose-800 dark:text-rose-200 flex items-center gap-2.5 animate-bounce">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="rounded-2xl border border-emerald-300 dark:border-emerald-900/60 bg-emerald-50/90 dark:bg-emerald-950/40 p-4 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 animate-entrance">
          {successMsg}
        </div>
      )}

      {/* Main Groundwater Card (Float 1) */}
      <FloatingCard variant="float-1" tilt={false} className="p-6 sm:p-8 space-y-5">
        {loading && !gw ? (
          <p className="text-xs sm:text-sm text-slate-500 dark:text-[#A7BACB]">Loading groundwater records...</p>
        ) : gw?.status === 'NO_VERIFIED_OBSERVATION' ? (
          <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs sm:text-sm text-amber-950 dark:text-amber-200 space-y-3">
            <p className="font-bold text-slate-900 dark:text-[#F1F7FC] text-base">
              No Verified Groundwater Observation for {gw.village_name}
            </p>
            <p className="text-slate-600 dark:text-[#A7BACB] leading-relaxed">{gw.message}</p>
            <div className="flex flex-wrap gap-4 pt-1">
              {(gw.official_portals || []).map((p) => (
                <a
                  key={p.url}
                  href={p.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 dark:text-[#00C8E8] hover:underline"
                >
                  <span>{p.name}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ))}
            </div>
          </div>
        ) : gw ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40">
                <span className="text-[11px] text-slate-500 dark:text-[#A7BACB] block">Latest Water Table</span>
                <span className="text-lg font-bold text-slate-900 dark:text-[#F1F7FC] animate-float-text">
                  {gw.latest_observation?.water_level_mbgl} m bgl
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40">
                <span className="text-[11px] text-slate-500 dark:text-[#A7BACB] block">Observation Age</span>
                <span className="text-sm font-bold text-slate-900 dark:text-[#F1F7FC]">
                  {gw.latest_observation?.observation_date} ({gw.days_since_latest}d ago)
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40">
                <span className="text-[11px] text-slate-500 dark:text-[#A7BACB] block">Aquifer Trend</span>
                <span className="text-sm font-bold text-slate-900 dark:text-[#F1F7FC]">{gw.trend_direction}</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40">
                <span className="text-[11px] text-slate-500 dark:text-[#A7BACB] block">Well ID &amp; Source</span>
                <span className="text-xs font-bold text-slate-900 dark:text-[#F1F7FC] block truncate">
                  {gw.latest_observation?.well_id}
                </span>
                <ProvenanceBadge
                  provenance={gw.latest_observation?.provenance_type}
                  isSimulated={gw.latest_observation?.is_simulated}
                />
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-[#A7BACB] leading-relaxed">{gw.message}</p>

            {/* Interactive Aquifer Cutaway Geological Strata Visual */}
            <div className="pt-2">
              <GroundwaterAquiferVisual
                waterLevelMbgl={gw.latest_observation?.water_level_mbgl ?? 6.4}
                trend={gw.trend_direction ?? 'stable'}
              />
            </div>

            {/* Depth Chart (Reversed Axis: deeper is lower on graph) */}
            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={gw.observations} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a5f' : '#e2e8f0'} />
                  <XAxis dataKey="observation_date" tick={{ fontSize: 11, fill: isDark ? '#A7BACB' : '#64748b' }} />
                  <YAxis
                    reversed
                    tick={{ fontSize: 11, fill: isDark ? '#A7BACB' : '#64748b' }}
                    label={{
                      value: 'Depth (m bgl - lower is deeper)',
                      angle: -90,
                      position: 'insideLeft',
                      fill: isDark ? '#A7BACB' : '#64748b',
                      fontSize: 10,
                    }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#102B40' : '#ffffff',
                      borderColor: isDark ? '#1e3a5f' : '#e2e8f0',
                      borderRadius: '16px',
                      color: isDark ? '#F1F7FC' : '#0f172a',
                      fontSize: '12px',
                      boxShadow: '0 8px 30px rgba(0,200,232,0.2)',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="water_level_mbgl"
                    name="Groundwater Depth (m bgl)"
                    stroke={isDark ? '#00C8E8' : '#0284c7'}
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        ) : null}
      </FloatingCard>

      {/* Forms Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Manual Reading Form (Float 2) */}
        <FloatingCard variant="float-2" tilt={true} className="lg:col-span-6 p-6 space-y-4">
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <PlusCircle className="h-4 w-4 text-[#18D6C0]" /> Enter Field Groundwater Reading
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">
              Record a field dip-meter tape measurement taken by the water secretary or Gram Panchayat officer.
            </p>

            {/* Real-time Well Ripple and Sounder Tape Visual */}
            <WellRippleVisual
              depthMbgl={Number(levelMbgl) || 6.4}
              condition={`Well ${wellId || 'Field Reading'}`}
              className="py-2"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                  Well Identifier
                </label>
                <input
                  type="text"
                  required
                  value={wellId}
                  onChange={(e) => setWellId(e.target.value)}
                  placeholder="e.g., DW-02"
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                  Depth to Water (m bgl)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={levelMbgl}
                  onChange={(e) => setLevelMbgl(e.target.value)}
                  placeholder="e.g., 6.4"
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                  Observation Date
                </label>
                <input
                  type="date"
                  required
                  value={obsDate}
                  onChange={(e) => setObsDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                  Provenance Level
                </label>
                <select
                  value={provenanceType}
                  onChange={(e) => setProvenanceType(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                >
                  <option value="user_entered">User / Panchayat Field Reading</option>
                  <option value="official_observation">Verified Official Department Reading</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                Data Source / Agency Description
              </label>
              <input
                type="text"
                required
                value={dataSource}
                onChange={(e) => setDataSource(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs focus:ring-2 focus:ring-[#00C8E8]"
              />
            </div>

            <GlowButton type="submit" variant="primary" size="md" icon={<PlusCircle className="h-4 w-4" />} className="w-full">
              Record Groundwater Observation
            </GlowButton>
          </form>
        </FloatingCard>

        {/* CGWB CSV Batch Importer (Float 3) */}
        <FloatingCard variant="float-3" tilt={true} className="lg:col-span-6 p-6 space-y-4">
          <form onSubmit={handleCsvImport} className="space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <Database className="h-4 w-4 text-[#00C8E8]" /> Import CGWB / WRIS CSV Dataset
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">
              Batch import dated groundwater levels for {selectedVillage?.name || 'this village'} from Central Ground
              Water Board (CGWB) or India-WRIS portal exports.
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                Select CSV File
              </label>
              <input
                type="file"
                accept=".csv,text/csv"
                required
                onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-cyan-600 file:text-white file:text-xs file:font-bold file:cursor-pointer"
              />
              <p className="text-[11px] text-slate-500 dark:text-[#A7BACB] mt-1">
                Required columns: <code>observation_date</code>, <code>water_level_mbgl</code>. Optional: <code>well_id</code>.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                Data Source Attribution
              </label>
              <input
                type="text"
                value={csvSource}
                onChange={(e) => setCsvSource(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs focus:ring-2 focus:ring-[#00C8E8]"
              />
            </div>

            <GlowButton type="submit" variant="secondary" size="md" icon={<Upload className="h-4 w-4" />} className="w-full">
              Upload &amp; Validate CSV
            </GlowButton>
          </form>
        </FloatingCard>
      </div>
    </div>
  );
};
