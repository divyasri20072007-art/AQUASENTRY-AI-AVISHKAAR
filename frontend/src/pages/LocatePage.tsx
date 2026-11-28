import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Compass,
  Database,
  Droplets,
  ExternalLink,
  FileText,
  Info,
  Layers,
  MapPin,
  Maximize2,
  PlusCircle,
  Radar,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Upload,
  Waves,
} from 'lucide-react';
import { api } from '../services/api';
import { useVillage } from '../hooks/useVillageContext';
import { useTheme } from '../hooks/useThemeContext';
import { WATER_IMAGES } from '../constants/waterImages';
import { FloatingCard } from '../components/animations/FloatingCard';
import { FloatingText } from '../components/animations/FloatingText';
import { GlowButton } from '../components/animations/GlowButton';
import { AquaLocateMap } from '../maps/AquaLocateMap';
import { getMockAquaLocate } from '../services/mockData';
import {
  AquaLocateAnalysisResponse,
  AquaLocateCellProperties,
  AquaLocateVerifiedWell,
  GwpCategory,
} from '../types/api';

const LANDSCAPE_TYPES = [
  'Agricultural Fields',
  'Open Rural Land',
  'Road & Transport Corridor',
  'Forest & Scrub',
  'Rocky Landscape / Hillock',
  'River / Stream Surroundings',
  'Dry / Fallow Land',
  'Village Habitation',
];

export const LocatePage: React.FC = () => {
  const { villages, selectedVillage } = useVillage();
  const { isDark } = useTheme();

  // Photo & Location State
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [landscapeType, setLandscapeType] = useState('Agricultural Fields');
  const [locationName, setLocationName] = useState('Srikakulam Survey Zone');

  // Coordinates
  const [latitude, setLatitude] = useState('18.2911');
  const [longitude, setLongitude] = useState('83.8410');
  const [areaKm, setAreaKm] = useState<number>(1.0);
  const [pinningMode, setPinningMode] = useState(false);
  const [gpsExtracted, setGpsExtracted] = useState<boolean | null>(null);

  // Analysis Result
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AquaLocateAnalysisResponse | null>(null);
  const [selectedCell, setSelectedCell] = useState<AquaLocateCellProperties | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recentAnalyses, setRecentAnalyses] = useState<any[]>([]);

  // Verification Form State
  const [wellId, setWellId] = useState('OBS-FIELD-01');
  const [wellLat, setWellLat] = useState('18.2925');
  const [wellLon, setWellLon] = useState('83.8435');
  const [wellDepth, setWellDepth] = useState('5.8');
  const [wellDate, setWellDate] = useState(new Date().toISOString().slice(0, 10));
  const [wellSource, setWellSource] = useState('Field Tape Piezometer Survey');
  const [savingObs, setSavingObs] = useState(false);
  const [obsSuccess, setObsSuccess] = useState<string | null>(null);

  // CSV Import State
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);
  const [csvSuccess, setCsvSuccess] = useState<string | null>(null);

  // Load initial analysis on mount
  useEffect(() => {
    // Immediate fallback with blue water zones
    setAnalysis(getMockAquaLocate(18.3321, 83.8712, areaKm));
    api
      .listAquaLocateAnalyses(10)
      .then((items) => {
        setRecentAnalyses(items);
        if (items && items.length > 0) {
          api.getAquaLocateResult(items[0].id).then(setAnalysis).catch(() => {});
        }
      })
      .catch(() => {});
  }, [areaKm]);

  // Update default coordinates when selected village changes
  useEffect(() => {
    if (selectedVillage && selectedVillage.location && !photoFile) {
      setLatitude(selectedVillage.location.latitude.toFixed(4));
      setLongitude(selectedVillage.location.longitude.toFixed(4));
      setLocationName(`${selectedVillage.name} Agricultural Corridor`);
    }
  }, [selectedVillage, photoFile]);

  // Handle photo selection
  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoPreview(reader.result as string);
    };
    reader.readAsDataURL(file);

    // Reset GPS status until analysis check
    setGpsExtracted(null);
    setError(null);
  };

  const handleSelectSampleLandscape = async () => {
    setError(null);
    const imageUrl = WATER_IMAGES.agriculturalField;
    setPhotoPreview(imageUrl);
    setLandscapeType('Agricultural Fields');
    try {
      const res = await fetch(imageUrl);
      const blob = await res.blob();
      const sampleFile = new File([blob], 'srikakulam_survey_landscape.jpg', { type: 'image/jpeg' });
      setPhotoFile(sampleFile);
    } catch {
      const dummyBlob = new Blob(['sample-landscape'], { type: 'image/jpeg' });
      const sampleFile = new File([dummyBlob], 'srikakulam_survey_landscape.jpg', { type: 'image/jpeg' });
      setPhotoFile(sampleFile);
    }
  };

  // Run AquaLocate Analysis
  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnalyzing(true);
    setError(null);
    setSelectedCell(null);

    try {
      const fd = new FormData();
      if (photoFile) {
        fd.append('file', photoFile);
      }
      if (latitude && longitude) {
        fd.append('latitude', latitude);
        fd.append('longitude', longitude);
      }
      fd.append('area_km', String(areaKm));
      fd.append('location_name', locationName);
      if (selectedVillage) {
        fd.append('village_id', String(selectedVillage.id));
      }

      const res = await api.analyzeAquaLocate(fd);
      setAnalysis(res);
      setGpsExtracted(res.gps_source === 'exif_metadata');

      // Refresh recent analyses
      api.listAquaLocateAnalyses(10).then(setRecentAnalyses);
    } catch (err: any) {
      if (err.message && err.message.includes('GPS_COORDINATES_REQUIRED')) {
        setError(
          'Photo does not contain embedded EXIF GPS tags. Please pin the location on the map or enter coordinates below.'
        );
      } else {
        setError(err.message || 'Groundwater potential analysis failed.');
      }
    } finally {
      setAnalyzing(false);
    }
  };

  // Handle map pinning
  const handlePinLocation = (lat: number, lon: number) => {
    setLatitude(lat.toFixed(6));
    setLongitude(lon.toFixed(6));
    setPinningMode(false);
  };

  // Submit verified observation
  const handleAddObservation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingObs(true);
    setObsSuccess(null);
    setError(null);

    try {
      await api.addAquaLocateObservation({
        analysis_id: analysis?.analysis_id,
        well_id: wellId,
        latitude: parseFloat(wellLat),
        longitude: parseFloat(wellLon),
        water_level_mbgl: parseFloat(wellDepth),
        observation_date: wellDate,
        data_source: wellSource,
        provenance_type: 'user_verified',
      });
      setObsSuccess(`Verified well ${wellId} (${wellDepth} m bgl) recorded successfully.`);

      // Refresh current analysis to show updated pins
      if (analysis) {
        const refreshed = await api.getAquaLocateResult(analysis.analysis_id);
        setAnalysis(refreshed);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to save well observation');
    } finally {
      setSavingObs(false);
    }
  };

  // Submit CSV Batch Import
  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvFile) return;
    setImportingCsv(true);
    setCsvSuccess(null);
    setError(null);

    try {
      const fd = new FormData();
      fd.append('file', csvFile);
      if (analysis) {
        fd.append('analysis_id', String(analysis.analysis_id));
      }
      const res = await api.importAquaLocateObservations(fd);
      setCsvSuccess(
        `Import complete: ${res.rows_inserted} wells inserted, ${res.rows_skipped_duplicate} duplicates skipped.`
      );

      // Refresh analysis
      if (analysis) {
        const refreshed = await api.getAquaLocateResult(analysis.analysis_id);
        setAnalysis(refreshed);
      }
    } catch (err: any) {
      setError(err.message || 'CSV batch import failed');
    } finally {
      setImportingCsv(false);
    }
  };

  const centerCoords: [number, number] = [
    parseFloat(latitude) || 18.2911,
    parseFloat(longitude) || 83.841,
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* Floating Header Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-cyan-900/40 p-6 sm:p-8 shadow-2xl transition-all duration-300 hover:border-cyan-400/50">
        <div className="absolute inset-0 z-0">
          <img
            src={WATER_IMAGES.aerialWatershed}
            alt="Watershed terrain"
            className="w-full h-full object-cover object-center filter saturate-110 animate-image-float"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900/98 via-slate-900/90 to-[#071827]/85 dark:from-[#071827]/98 dark:via-[#091F35]/92 dark:to-[#071827]/85 backdrop-blur-[2px]" />
        </div>

        <div className="relative z-10 max-w-3xl space-y-2 text-white">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00C8E8]/20 text-[#00C8E8] text-xs font-bold border border-cyan-400/30 animate-badge-bob">
            <Radar className="h-3.5 w-3.5 text-[#00C8E8]" />
            <span>AQUALOCATE · AI UNDERGROUND GROUNDWATER POTENTIAL</span>
          </div>
          <FloatingText as="h2" gradient="cyan-teal" className="text-2xl sm:text-3xl font-extrabold">
            Underground Groundwater Potential Detection
          </FloatingText>
          <p className="text-xs sm:text-sm text-slate-300 dark:text-[#A7BACB] leading-relaxed">
            Upload a photograph of any geographical place (agricultural fields, roads, forests, dry land, villages) or
            pin coordinates on the map. Synthesizes satellite digital elevation, geological formations, soil
            permeability, drainage density, and rainfall to reveal where underground groundwater is most likely to occur.
          </p>
        </div>
      </div>

      {/* Main Analysis Workflow Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Step 1 & 2: Upload Photo & Location Pinning (Float 1) */}
        <FloatingCard variant="float-1" tilt={true} className="lg:col-span-5 p-6 space-y-5">
          <form onSubmit={handleAnalyze} className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
                <Camera className="h-4 w-4 text-[#00C8E8]" /> 1. Upload Field Photograph
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 text-[#00C8E8] border border-cyan-400/20">
                Any Landscape
              </span>
            </div>

            {/* Drag & Drop Upload Zone */}
            <div className="relative rounded-2xl border-2 border-dashed border-slate-300 dark:border-cyan-900/60 bg-white/50 dark:bg-[#071827]/50 p-4 text-center hover:border-cyan-400/60 transition-colors">
              <input
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                onChange={handlePhotoSelect}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
              />
              {photoPreview ? (
                <div className="space-y-3 relative z-10 pointer-events-none">
                  <div className="relative h-44 w-full rounded-xl overflow-hidden border border-slate-200 dark:border-cyan-950">
                    <img src={photoPreview} alt="Uploaded site preview" className="w-full h-full object-cover" />
                    {gpsExtracted !== null && (
                      <span
                        className={`absolute top-2 right-2 px-2.5 py-1 rounded-full text-[10px] font-extrabold backdrop-blur-md shadow-md flex items-center gap-1.5 ${
                          gpsExtracted
                            ? 'bg-emerald-500/90 text-white'
                            : 'bg-amber-500/90 text-white'
                        }`}
                      >
                        {gpsExtracted ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                        {gpsExtracted ? 'EXIF GPS Detected' : 'Manual Coordinates Mode'}
                      </span>
                    )}
                  </div>
                  <span className="inline-block text-xs font-bold text-sky-600 dark:text-[#00C8E8] pointer-events-auto">
                    Click anywhere to change photograph
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-6 space-y-2 relative z-10 pointer-events-none">
                  <div className="h-12 w-12 rounded-2xl bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-center text-[#00C8E8] animate-bounce">
                    <Upload className="h-6 w-6" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-800 dark:text-[#F1F7FC] block">
                      Click to choose photo or drag &amp; drop
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-[#A7BACB]">
                      Roads, fields, forests, villages, rocky terrain (JPG, PNG)
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* 1-Click Sample Landscape Photo */}
            <div className="flex items-center gap-2 pt-0.5 text-xs">
              <span className="text-[11px] text-slate-500 dark:text-[#A7BACB] font-bold">Or load sample:</span>
              <button
                type="button"
                onClick={handleSelectSampleLandscape}
                className="px-2.5 py-1 rounded-lg bg-cyan-500/10 text-[#00C8E8] border border-cyan-400/30 text-[11px] font-bold hover:bg-cyan-500/20 cursor-pointer transition"
              >
                🌾 Srikakulam Agricultural Field Sample
              </button>
            </div>

            {/* Landscape Environment Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                Landscape Environment Type
              </label>
              <select
                value={landscapeType}
                onChange={(e) => setLandscapeType(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
              >
                {LANDSCAPE_TYPES.map((lt) => (
                  <option key={lt} value={lt}>
                    {lt}
                  </option>
                ))}
              </select>
            </div>

            {/* Step 2: Location Extraction & Selection */}
            <div className="pt-2 border-t border-slate-200/80 dark:border-cyan-900/40 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs text-slate-900 dark:text-[#F1F7FC] flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#18D6C0]" /> 2. Site Location Coordinates
                </h4>
                <button
                  type="button"
                  onClick={() => setPinningMode(!pinningMode)}
                  className={`text-[10px] font-bold px-2.5 py-1 rounded-full border transition-all ${
                    pinningMode
                      ? 'bg-amber-500 text-white border-amber-400 animate-pulse'
                      : 'bg-cyan-500/10 text-[#00C8E8] border-cyan-400/30 hover:bg-cyan-500/20'
                  }`}
                >
                  {pinningMode ? 'Click Map to Pin' : 'Pin on Map'}
                </button>
              </div>

              <div>
                <input
                  type="text"
                  placeholder="Location Name (e.g., Alikam Field Site)"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-[#A7BACB] mb-0.5">
                    Latitude (°N)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-[#A7BACB] mb-0.5">
                    Longitude (°E)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                  />
                </div>
              </div>
            </div>

            {/* Step 3: Analysis Area Selection */}
            <div className="pt-2 border-t border-slate-200/80 dark:border-cyan-900/40 space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB]">
                3. Analysis Survey Area
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: '1 km × 1 km', val: 1.0, sub: '100m Grid' },
                  { label: '2 km × 2 km', val: 2.0, sub: '200m Grid' },
                  { label: '5 km × 5 km', val: 5.0, sub: '500m Grid' },
                ].map((item) => (
                  <button
                    key={item.val}
                    type="button"
                    onClick={() => setAreaKm(item.val)}
                    className={`p-2 rounded-xl text-xs font-bold border transition-all text-center ${
                      areaKm === item.val
                        ? 'bg-cyan-500/20 text-[#00C8E8] border-cyan-400 shadow-md'
                        : 'bg-slate-50 dark:bg-[#071827] text-slate-600 dark:text-[#A7BACB] border-slate-200 dark:border-cyan-900/40'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="block text-[9px] text-slate-400 font-normal">{item.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 p-3 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2 animate-bounce">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <GlowButton
              type="submit"
              variant="primary"
              size="lg"
              loading={analyzing}
              icon={<Radar className="h-4 w-4" />}
              className="w-full"
            >
              Detect Groundwater Potential
            </GlowButton>

            <p className="text-[10px] text-slate-400 dark:text-[#A7BACB] leading-relaxed text-center">
              Scientific notice: Satellite remote sensing and GIS weighted overlay indicate hydrogeological favorability,
              not direct underground visibility.
            </p>
          </form>
        </FloatingCard>

        {/* Step 5: Groundwater Potential Map (The Star Feature) (Float 2) */}
        <FloatingCard variant="float-2" tilt={false} className="lg:col-span-7 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
                <Radar className="h-5 w-5 text-[#00C8E8] animate-spin-slow" />
                Groundwater Potential Map (AHP Weighted Overlay)
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#A7BACB]">
                Blue zones indicate high infiltration, permeable alluvium, and favorable slope.
              </p>
            </div>
            {analysis && (
              <span
                className="text-xs font-black px-3 py-1 rounded-full text-white uppercase tracking-wider shadow-md"
                style={{ backgroundColor: analysis.overall_color || '#00509d' }}
              >
                {analysis.overall_potential_category} Potential
              </span>
            )}
          </div>

          {/* Interactive Leaflet Map Component */}
          <AquaLocateMap
            center={centerCoords}
            areaKm={areaKm}
            boundingBox={
              analysis
                ? {
                    min_latitude: analysis.geojson_grid.bbox[1],
                    max_latitude: analysis.geojson_grid.bbox[3],
                    min_longitude: analysis.geojson_grid.bbox[0],
                    max_longitude: analysis.geojson_grid.bbox[2],
                  }
                : undefined
            }
            geojsonGrid={analysis ? (analysis.geojson_grid as any) : null}
            selectedCell={selectedCell}
            onSelectCell={setSelectedCell}
            verifiedWells={analysis ? analysis.nearby_verified_wells : []}
            pinningMode={pinningMode}
            onPinLocation={handlePinLocation}
            heightClass="h-96 sm:h-[420px]"
            locationName={locationName}
          />

          {/* Interactive Clicked Cell Inspector */}
          {selectedCell && (
            <div className="p-4 rounded-2xl bg-white/80 dark:bg-[#071827]/90 border border-cyan-500/40 shadow-xl space-y-2 animate-entrance">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
                  <span className="h-3 w-3 rounded-md" style={{ backgroundColor: selectedCell.color }} />
                  Zone #{selectedCell.cell_id} Details:
                  <strong style={{ color: selectedCell.color }}>{selectedCell.category} Potential</strong>
                </span>
                <span className="text-xs font-black text-[#00C8E8]">{selectedCell.gwpi_score}/100</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-[#A7BACB]">{selectedCell.explanation}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] pt-1">
                <div className="p-2 rounded-xl bg-slate-100 dark:bg-[#102B40] text-slate-700 dark:text-[#F1F7FC]">
                  <span className="block text-slate-400">Elevation:</span>
                  <strong>{selectedCell.elevation_m}m MSL</strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-100 dark:bg-[#102B40] text-slate-700 dark:text-[#F1F7FC]">
                  <span className="block text-slate-400">Slope:</span>
                  <strong>{selectedCell.slope_degrees}° gradient</strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-100 dark:bg-[#102B40] text-slate-700 dark:text-[#F1F7FC]">
                  <span className="block text-slate-400">Drainage Axis:</span>
                  <strong>{selectedCell.drainage_proximity_m}m distance</strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-100 dark:bg-[#102B40] text-slate-700 dark:text-[#F1F7FC]">
                  <span className="block text-slate-400">Soil:</span>
                  <strong className="truncate block">{selectedCell.soil_type}</strong>
                </div>
              </div>
            </div>
          )}
        </FloatingCard>
      </div>

      {/* Step 6: Explainable Results & Geological Characterization (Float 3) */}
      {analysis && (
        <FloatingCard variant="float-3" tilt={false} className="p-6 sm:p-8 space-y-6 animate-entrance">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 dark:border-cyan-900/40 pb-4">
            <div>
              <FloatingText as="h3" gradient="cyan-teal" className="text-xl font-extrabold">
                Hydrogeological Potential Synthesis: {analysis.overall_potential_category}
              </FloatingText>
              <p className="text-xs text-slate-500 dark:text-[#A7BACB]">
                Mean potential score: {analysis.mean_potential_score}/100 · {analysis.high_potential_area_pct}% of surveyed
                area exhibits High or Very High potential.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-cyan-500/10 text-[#00C8E8] border border-cyan-400/30">
                Confidence: {analysis.confidence_level}
              </span>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-400/30">
                Completeness: {analysis.data_completeness_pct}%
              </span>
            </div>
          </div>

          {/* 4 Environmental Pillars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white/70 dark:bg-[#071827]/70 border border-slate-200/80 dark:border-cyan-900/40 space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-[#00C8E8]">
                Geological Formation
              </span>
              <h5 className="font-bold text-xs text-slate-900 dark:text-[#F1F7FC]">{analysis.geological_formation}</h5>
              <p className="text-[10px] text-slate-500 dark:text-[#A7BACB]">GSI 1:50k Regional Mapping</p>
            </div>

            <div className="p-4 rounded-2xl bg-white/70 dark:bg-[#071827]/70 border border-slate-200/80 dark:border-cyan-900/40 space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-[#18D6C0]">
                Dominant Soil Series
              </span>
              <h5 className="font-bold text-xs text-slate-900 dark:text-[#F1F7FC]">{analysis.dominant_soil}</h5>
              <p className="text-[10px] text-slate-500 dark:text-[#A7BACB]">High infiltration capacity</p>
            </div>

            <div className="p-4 rounded-2xl bg-white/70 dark:bg-[#071827]/70 border border-slate-200/80 dark:border-cyan-900/40 space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-[#00C8E8]">
                Topography &amp; Slope
              </span>
              <h5 className="font-bold text-xs text-slate-900 dark:text-[#F1F7FC]">
                {analysis.terrain_elevation_range_m} (Mean {analysis.mean_slope_degrees}°)
              </h5>
              <p className="text-[10px] text-slate-500 dark:text-[#A7BACB]">NASA SRTM 30m Digital Elevation</p>
            </div>

            <div className="p-4 rounded-2xl bg-white/70 dark:bg-[#071827]/70 border border-slate-200/80 dark:border-cyan-900/40 space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-[#18D6C0]">
                Annual Precipitation
              </span>
              <h5 className="font-bold text-xs text-slate-900 dark:text-[#F1F7FC]">
                {analysis.rainfall_annual_mm} mm / year
              </h5>
              <p className="text-[10px] text-slate-500 dark:text-[#A7BACB]">Open-Meteo &amp; IMD Normal</p>
            </div>
          </div>

          {/* Contributing Multi-Criteria Factors */}
          <div className="space-y-3">
            <h4 className="font-bold text-sm text-slate-900 dark:text-[#F1F7FC]">Contributing AHP Factor Rationale:</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {analysis.contributing_factors.map((f, i) => (
                <div
                  key={i}
                  className="p-4 rounded-2xl bg-white/60 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40 space-y-1 transition-all hover:border-cyan-400/50"
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-900 dark:text-[#F1F7FC]">{f.factor}</span>
                    <span className="text-[#00C8E8]">{f.weight_pct}% weight</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">{f.detail}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Scientific Limitations & Transparency Alert */}
          <div className="p-5 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 space-y-2 text-xs">
            <h5 className="font-bold text-sky-950 dark:text-[#00C8E8] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" /> Scientific Integrity Commitments &amp; Limitations
            </h5>
            <ul className="space-y-1.5 text-slate-700 dark:text-[#A7BACB]">
              {analysis.scientific_limitations.map((lim, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-[#00C8E8] font-bold">•</span>
                  <span>{lim}</span>
                </li>
              ))}
            </ul>
          </div>
        </FloatingCard>
      )}

      {/* Step 7: Groundwater Verification & Field Measurements (Float 4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Add Verified Well Form */}
        <FloatingCard variant="float-4" tilt={true} className="lg:col-span-6 p-6 space-y-4">
          <form onSubmit={handleAddObservation} className="space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <PlusCircle className="h-4 w-4 text-[#18D6C0]" /> Verify Well at Survey Coordinates
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A7BACB]">
              Add confirmed field groundwater observations to validate the AquaLocate prediction model against actual
              well water table measurements.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 dark:text-[#A7BACB] mb-0.5">
                  Well ID
                </label>
                <input
                  type="text"
                  required
                  value={wellId}
                  onChange={(e) => setWellId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 dark:text-[#A7BACB] mb-0.5">
                  Depth to Water (m bgl)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={wellDepth}
                  onChange={(e) => setWellDepth(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 dark:text-[#A7BACB] mb-0.5">
                  Latitude (°N)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={wellLat}
                  onChange={(e) => setWellLat(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 dark:text-[#A7BACB] mb-0.5">
                  Longitude (°E)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={wellLon}
                  onChange={(e) => setWellLon(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 dark:text-[#A7BACB] mb-0.5">
                  Observation Date
                </label>
                <input
                  type="date"
                  required
                  value={wellDate}
                  onChange={(e) => setWellDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 dark:text-[#A7BACB] mb-0.5">
                  Data Source Attribution
                </label>
                <input
                  type="text"
                  required
                  value={wellSource}
                  onChange={(e) => setWellSource(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs"
                />
              </div>
            </div>

            {obsSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400">
                {obsSuccess}
              </div>
            )}

            <GlowButton type="submit" variant="secondary" size="md" loading={savingObs} className="w-full">
              Record Verified Well
            </GlowButton>
          </form>
        </FloatingCard>

        {/* Batch CSV Importer for Wells */}
        <FloatingCard variant="float-1" tilt={true} className="lg:col-span-6 p-6 space-y-4">
          <form onSubmit={handleImportCsv} className="space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <Database className="h-4 w-4 text-[#00C8E8]" /> Import Verified Well CSV Dataset
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A7BACB]">
              Batch import GPS-tagged groundwater observations to overlay on the potential map.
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
                Required columns: <code>well_id</code>, <code>latitude</code>, <code>longitude</code>,{' '}
                <code>water_level_mbgl</code>, <code>observation_date</code>.
              </p>
            </div>

            {csvSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400">
                {csvSuccess}
              </div>
            )}

            <GlowButton
              type="submit"
              variant="primary"
              size="md"
              loading={importingCsv}
              icon={<Upload className="h-4 w-4" />}
              className="w-full"
            >
              Upload &amp; Overlay Verified Wells
            </GlowButton>
          </form>

          {/* Recent Survey History */}
          {recentAnalyses.length > 0 && (
            <div className="pt-3 border-t border-slate-200/80 dark:border-cyan-900/40 space-y-2">
              <span className="text-xs font-bold text-slate-700 dark:text-[#A7BACB]">Recent Potential Surveys:</span>
              <div className="flex flex-wrap gap-2">
                {recentAnalyses.slice(0, 5).map((a) => (
                  <button
                    key={a.id}
                    onClick={async () => {
                      const full = await api.getAquaLocateResult(a.id);
                      setAnalysis(full);
                      setLatitude(String(full.center_latitude));
                      setLongitude(String(full.center_longitude));
                      setLocationName(full.location_name);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#071827] border border-slate-200 dark:border-cyan-900/40 text-[11px] font-semibold text-slate-700 dark:text-[#A7BACB] hover:border-cyan-400 transition-colors"
                  >
                    {a.location_name} ({a.overall_potential_category})
                  </button>
                ))}
              </div>
            </div>
          )}
        </FloatingCard>
      </div>
    </div>
  );
};
