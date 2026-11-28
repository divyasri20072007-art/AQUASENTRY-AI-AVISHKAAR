import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  GitCompare,
  Info,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { api } from '../services/api';
import { useVillage } from '../hooks/useVillageContext';
import { RiskBadge } from '../components/RiskBadge';
import { ResourceType, VisionAnalysisResponse } from '../types/api';
import { WATER_IMAGES } from '../constants/waterImages';
import { FloatingCard } from '../components/animations/FloatingCard';
import { FloatingText } from '../components/animations/FloatingText';
import { GlowButton } from '../components/animations/GlowButton';
import { FloatingImage } from '../components/animations/FloatingImage';
import { ScannerVisual } from '../components/visuals/ScannerVisual';
import { WellRippleVisual } from '../components/visuals/WellRippleVisual';

export const VisionPage: React.FC = () => {
  const { selectedVillageId, selectedVillage } = useVillage();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resourceType, setResourceType] = useState<ResourceType>('water_tank');
  const [resourceLabel, setResourceLabel] = useState('');
  const [obsDate, setObsDate] = useState(new Date().toISOString().slice(0, 10));
  const [tankHeightM, setTankHeightM] = useState('');
  const [tankDiameterM, setTankDiameterM] = useState('');
  const [refScalePct, setRefScalePct] = useState('');
  const [fieldVal, setFieldVal] = useState('');
  const [fieldUnit, setFieldUnit] = useState('m');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VisionAnalysisResponse | null>(null);
  const [history, setHistory] = useState<VisionAnalysisResponse[]>([]);

  const [baselineId, setBaselineId] = useState<string>('');
  const [followupId, setFollowupId] = useState<string>('');
  const [comparison, setComparison] = useState<any>(null);
  const [dragActive, setDragActive] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const res = await api.getVisionHistory(selectedVillageId || undefined);
      setHistory(res.analyses || []);
    } catch {
      // ignore initial empty
    }
  }, [selectedVillageId]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleFileChange = (f: File | null) => {
    setFile(f);
    setError(null);
    if (f) {
      setPreviewUrl(URL.createObjectURL(f));
    } else {
      setPreviewUrl(null);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const handleSelectSample = async (sampleType: 'tank' | 'well') => {
    setError(null);
    const imageUrl = sampleType === 'tank' ? WATER_IMAGES.waterTank : WATER_IMAGES.openWell;
    setPreviewUrl(imageUrl);
    setResourceType(sampleType === 'tank' ? 'water_tank' : 'open_well');
    setResourceLabel(sampleType === 'tank' ? 'Alikam Panchayat Overhead Tank' : 'Alikam Community Well');
    try {
      const res = await fetch(imageUrl);
      const blob = await res.blob();
      const sampleFile = new File([blob], `${sampleType}_sample.jpg`, { type: 'image/jpeg' });
      setFile(sampleFile);
    } catch {
      const dummyBlob = new Blob(['sample-water-resource-image'], { type: 'image/jpeg' });
      const sampleFile = new File([dummyBlob], `${sampleType}_sample.jpg`, { type: 'image/jpeg' });
      setFile(sampleFile);
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a JPG, JPEG, or PNG photograph first.');
      return;
    }
    setSubmitting(true);
    setError(null);

    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('resource_type', resourceType);
      if (selectedVillageId) fd.append('village_id', String(selectedVillageId));
      if (resourceLabel.trim()) fd.append('resource_label', resourceLabel.trim());
      if (obsDate) fd.append('observation_date', obsDate);
      if (tankHeightM) fd.append('tank_height_m', tankHeightM);
      if (tankDiameterM) fd.append('tank_diameter_m', tankDiameterM);
      if (refScalePct) fd.append('reference_scale_pct', refScalePct);
      if (fieldVal) {
        fd.append('field_measurement_value', fieldVal);
        fd.append('field_measurement_unit', fieldUnit);
      }

      const res: VisionAnalysisResponse = await api.analyzeVision(fd);
      setResult(res);
      await loadHistory();
    } catch (err: any) {
      setError(err.message || 'Image analysis failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompare = async () => {
    if (!baselineId || !followupId) return;
    setError(null);
    try {
      const res = await api.compareVision(Number(baselineId), Number(followupId));
      setComparison(res);
    } catch (err: any) {
      setError(err.message || 'Comparison failed');
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Floating Header Banner with Real Open-Well / Reservoir Imagery */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-cyan-900/40 p-6 sm:p-8 shadow-2xl transition-all duration-300 hover:border-cyan-400/50">
        <div className="absolute inset-0 z-0">
          <img
            src={WATER_IMAGES.openWell}
            alt="Water monitoring well"
            className="w-full h-full object-cover object-center filter saturate-110 animate-image-float"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900/95 via-slate-900/85 to-[#071827]/80 dark:from-[#071827]/98 dark:via-[#091F35]/92 dark:to-[#071827]/85 backdrop-blur-[2px]" />
        </div>

        <div className="relative z-10 max-w-3xl space-y-2 text-white">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00C8E8]/20 text-[#00C8E8] text-xs font-bold border border-cyan-400/30 animate-badge-bob">
            <Camera className="h-3.5 w-3.5" />
            <span>OPTION 1 · INDEPENDENT COMPUTER VISION MODE</span>
          </div>
          <FloatingText as="h2" gradient="cyan-teal" className="text-2xl sm:text-3xl font-extrabold">
            AquaVision — Image-Based Water Monitoring
          </FloatingText>
          <p className="text-xs sm:text-sm text-slate-300 dark:text-[#A7BACB] leading-relaxed">
            Upload photographs of storage tanks, open wells, village ponds, or small reservoirs for transparent visual
            water-region estimation. Operates independently without requiring weather or groundwater data.
          </p>
        </div>
      </div>

      {/* Honest Scope Banner */}
      <FloatingCard variant="float-1" tilt={false} className="rounded-2xl border-cyan-500/30 bg-cyan-500/10 dark:bg-cyan-950/40 p-4 text-xs text-slate-800 dark:text-cyan-200 flex items-start gap-3 backdrop-blur-sm">
        <Info className="h-4 w-4 text-[#00C8E8] shrink-0 mt-0.5 animate-pulse" />
        <div className="space-y-1">
          <p className="font-bold text-slate-900 dark:text-[#F1F7FC]">
            Technical Honesty &amp; Calibration Rules
          </p>
          <p className="text-slate-600 dark:text-[#A7BACB] leading-relaxed">
            Uses a transparent OpenCV HSV/texture baseline. An open-well photo reflects only visible surface water inside
            the shaft—it <strong>cannot measure total underground groundwater reserves</strong>. Tank volume requires
            dimensions and calibration. If unsuitable or uncalibrated, honest limits are stated.
          </p>
        </div>
      </FloatingCard>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload Form Card (Float 2) */}
        <FloatingCard variant="float-2" tilt={true} className="lg:col-span-5 p-6 space-y-4">
          <form onSubmit={handleAnalyze} className="space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#00C8E8]" /> Upload Resource Photograph
            </h3>

            {/* Interactive Drag & Drop Area with Floating Icon */}
            <label
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              className={`relative block border-2 border-dashed rounded-3xl p-6 text-center cursor-pointer transition-all duration-300 ${
                dragActive
                  ? 'border-[#00C8E8] bg-cyan-500/15 scale-[1.02] shadow-[0_0_25px_rgba(0,200,232,0.3)]'
                  : 'border-slate-300 dark:border-cyan-900/40 hover:border-[#00C8E8] bg-slate-50/70 dark:bg-[#071827]/60 hover:shadow-md'
              }`}
            >
              <input
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
              />
              <div className="relative z-10 pointer-events-none">
                <Upload className="h-9 w-9 text-[#00C8E8] mx-auto mb-2 animate-float-text" />
                <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-[#F1F7FC]">
                  {file ? file.name : 'Click to choose image or drag & drop photograph'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-[#A7BACB] mt-1">
                  Supports JPG, JPEG, PNG · Max 10 MB · Click anywhere to browse files
                </p>
              </div>
            </label>

            {/* 1-Click Fast Sample Photo Selector */}
            <div className="flex items-center gap-2 pt-1 text-xs">
              <span className="text-[11px] text-slate-500 dark:text-[#A7BACB] font-bold">Or try sample:</span>
              <button
                type="button"
                onClick={() => handleSelectSample('tank')}
                className="px-2.5 py-1 rounded-lg bg-cyan-500/10 text-[#00C8E8] border border-cyan-400/30 text-[11px] font-bold hover:bg-cyan-500/20 cursor-pointer transition"
              >
                💧 Overhead Tank
              </button>
              <button
                type="button"
                onClick={() => handleSelectSample('well')}
                className="px-2.5 py-1 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-400/30 text-[11px] font-bold hover:bg-teal-500/20 cursor-pointer transition"
              >
                🌊 Community Well
              </button>
            </div>

            {previewUrl && (
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-cyan-900/50 bg-slate-100 dark:bg-[#071827] shadow-lg">
                <img src={previewUrl} alt="Selected preview" className="w-full h-44 object-contain animate-image-float" />
                <span className="absolute bottom-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-900/80 text-white backdrop-blur-sm">
                  Selected Photograph
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#A7BACB] mb-1">
                  Resource Type
                </label>
                <select
                  value={resourceType}
                  onChange={(e) => setResourceType(e.target.value as ResourceType)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                >
                  <option value="water_tank">Water Storage Tank (MVP)</option>
                  <option value="open_well">Open Well (MVP)</option>
                  <option value="village_pond">Village Pond</option>
                  <option value="small_reservoir">Small Reservoir</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#A7BACB] mb-1">
                  Observation Date
                </label>
                <input
                  type="date"
                  value={obsDate}
                  onChange={(e) => setObsDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#A7BACB] mb-1">
                Resource Label (linked to {selectedVillage?.name || 'village'})
              </label>
              <input
                type="text"
                placeholder="e.g., Alikam Panchayat OHT-1 or West Open Well"
                value={resourceLabel}
                onChange={(e) => setResourceLabel(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs focus:ring-2 focus:ring-[#00C8E8]"
              />
            </div>

            {/* Optional Calibration Accordion */}
            <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#071827]/70 border border-slate-200 dark:border-cyan-900/40 space-y-2.5">
              <p className="text-xs font-bold text-slate-800 dark:text-[#F1F7FC] flex items-center gap-1.5">
                <span>Optional Calibration &amp; Field Measurement</span>
              </p>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  step="0.1"
                  placeholder="Height (m)"
                  value={tankHeightM}
                  onChange={(e) => setTankHeightM(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-cyan-900/50 bg-white dark:bg-[#102B40] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F1F7FC]"
                />
                <input
                  type="number"
                  step="0.1"
                  placeholder="Diameter (m)"
                  value={tankDiameterM}
                  onChange={(e) => setTankDiameterM(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-cyan-900/50 bg-white dark:bg-[#102B40] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F1F7FC]"
                />
                <input
                  type="number"
                  step="1"
                  placeholder="Scale (0-100%)"
                  value={refScalePct}
                  onChange={(e) => setRefScalePct(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-cyan-900/50 bg-white dark:bg-[#102B40] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F1F7FC]"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  step="0.01"
                  placeholder="Field Value"
                  value={fieldVal}
                  onChange={(e) => setFieldVal(e.target.value)}
                  className="col-span-2 rounded-lg border border-slate-300 dark:border-cyan-900/50 bg-white dark:bg-[#102B40] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F1F7FC]"
                />
                <input
                  type="text"
                  placeholder="Unit (m / L)"
                  value={fieldUnit}
                  onChange={(e) => setFieldUnit(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-cyan-900/50 bg-white dark:bg-[#102B40] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F1F7FC]"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 p-3 text-xs text-rose-800 dark:text-rose-200 animate-bounce">
                {error}
              </div>
            )}

            <GlowButton
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              icon={<Camera className="h-4 w-4" />}
              className="w-full"
            >
              Analyze Water Photograph
            </GlowButton>
          </form>
        </FloatingCard>

        {/* Output & Multi-Date Comparison (Float 3) */}
        <div className="lg:col-span-7 space-y-6">
          {result ? (
            <FloatingCard variant="float-3" tilt={true} className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <FloatingText as="h3" gradient="cyan-teal" className="text-base sm:text-lg font-bold">
                    AquaVision Detection Result
                  </FloatingText>
                  <p className="text-xs text-slate-500 dark:text-[#A7BACB]">
                    Method: {result.method_label} · Date: {result.observation_date}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <RiskBadge category={result.visible_water_condition} size="md" />
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 dark:bg-[#102B40] text-slate-700 dark:text-[#00C8E8] border border-slate-200 dark:border-cyan-800/60 animate-badge-bob">
                    Confidence: {result.measurement_confidence}
                  </span>
                </div>
              </div>

              {/* Side-by-Side Images with Subtle Breathing Animation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {result.original_url && (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-600 dark:text-[#A7BACB]">Uploaded Photograph</p>
                    <FloatingImage
                      src={result.original_url}
                      alt="Original"
                      containerClassName="h-48"
                      imageClassName="object-contain"
                    />
                  </div>
                )}

                {result.annotated_url && (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-600 dark:text-[#A7BACB]">Detected Water Overlay</p>
                    <ScannerVisual
                      label="OpenCV Water Segmentation Mask"
                      confidence={result.measurement_confidence}
                      className="h-48"
                    >
                      <img
                        src={result.annotated_url}
                        alt="Annotated water region"
                        className="w-full h-full object-contain"
                      />
                    </ScannerVisual>
                  </div>
                )}
              </div>

              {/* Metric Indicators */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40">
                  <span className="text-[11px] text-slate-500 dark:text-[#A7BACB] block">Resource</span>
                  <span className="text-sm font-bold text-slate-900 dark:text-[#F1F7FC] capitalize">
                    {result.resource_type.replace('_', ' ')}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40">
                  <span className="text-[11px] text-slate-500 dark:text-[#A7BACB] block">Visible Coverage</span>
                  <span className="text-sm font-bold text-slate-900 dark:text-[#F1F7FC] animate-float-text">
                    {result.visible_water_coverage_pct !== null && result.visible_water_coverage_pct !== undefined
                      ? `${result.visible_water_coverage_pct}%`
                      : 'Unclear'}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40">
                  <span className="text-[11px] text-slate-500 dark:text-[#A7BACB] block">Calibrated Volume</span>
                  <span className="text-sm font-bold text-slate-900 dark:text-[#F1F7FC]">
                    {result.is_calibrated && result.estimated_level_pct !== null
                      ? `${result.estimated_level_pct}%`
                      : 'Uncalibrated'}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40">
                  <span className="text-[11px] text-slate-500 dark:text-[#A7BACB] block">Quality Status</span>
                  <span className="text-sm font-bold text-slate-900 dark:text-[#F1F7FC]">
                    {result.diagnostics?.quality_status || 'Verified Valid'}
                  </span>
                </div>
              </div>

              {/* Explanations & Limitations Notice */}
              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#071827]/80 border border-slate-200 dark:border-cyan-900/40 space-y-1">
                  <p className="font-bold text-slate-800 dark:text-[#F1F7FC]">Observation Explanation:</p>
                  <p className="text-slate-600 dark:text-[#A7BACB] leading-relaxed">{result.explanation}</p>
                </div>
                {result.limitations?.length > 0 && (
                  <div className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800/50 text-amber-900 dark:text-amber-200 space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-500" /> Technical Limitations:
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                      {result.limitations.map((lim: string, idx: number) => (
                        <li key={idx}>{lim}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </FloatingCard>
          ) : (
            <FloatingCard variant="float-4" tilt={true} className="p-8 text-center space-y-4">
              <WellRippleVisual depthMbgl={6.2} condition="Interactive Stone Well Simulation" />
              <h4 className="font-bold text-base text-slate-800 dark:text-[#F1F7FC]">No Photo Uploaded Yet</h4>
              <p className="text-xs text-slate-500 dark:text-[#A7BACB] max-w-md mx-auto leading-relaxed">
                Upload a photograph of an overhead tank, open well, village pond, or small reservoir on the left.
                AquaVision will segment the water surface boundary and evaluate visible water levels.
              </p>
            </FloatingCard>
          )}

          {/* Multi-Date Comparison Tool (Float 1) */}
          <FloatingCard variant="float-1" tilt={true} className="p-6 space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <GitCompare className="h-4 w-4 text-[#18D6C0]" /> Multi-Date Observation Comparison
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A7BACB]">
              Compare two photographs of the same water resource over time to detect visible level changes:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#A7BACB] mb-1">
                  Baseline (Earlier Date)
                </label>
                <select
                  value={baselineId}
                  onChange={(e) => setBaselineId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs"
                >
                  <option value="">Select baseline photo...</option>
                  {history.map((h) => (
                    <option key={h.analysis_id} value={h.analysis_id}>
                      #{h.analysis_id} · {h.resource_type} ({h.observation_date}) - {h.visible_water_condition}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#A7BACB] mb-1">
                  Follow-up (Later Date)
                </label>
                <select
                  value={followupId}
                  onChange={(e) => setFollowupId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs"
                >
                  <option value="">Select follow-up photo...</option>
                  {history.map((h) => (
                    <option key={h.analysis_id} value={h.analysis_id}>
                      #{h.analysis_id} · {h.resource_type} ({h.observation_date}) - {h.visible_water_condition}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <GlowButton
              variant="secondary"
              size="md"
              onClick={handleCompare}
              disabled={!baselineId || !followupId}
              icon={<GitCompare className="h-4 w-4" />}
            >
              Compare Two Observations
            </GlowButton>

            {comparison && (
              <div className="p-4 rounded-2xl bg-cyan-500/10 dark:bg-cyan-950/40 border border-cyan-500/30 space-y-2 text-xs mt-3 animate-entrance">
                <div className="flex items-center justify-between font-bold text-slate-900 dark:text-[#F1F7FC]">
                  <span>Visible Condition Trend:</span>
                  <span className="text-[#00C8E8] uppercase">{comparison.change_direction}</span>
                </div>
                <p className="text-slate-600 dark:text-[#A7BACB] leading-relaxed">{comparison.summary}</p>
              </div>
            )}
          </FloatingCard>
        </div>
      </div>
    </div>
  );
};
