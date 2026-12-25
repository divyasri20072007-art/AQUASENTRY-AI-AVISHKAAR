import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Database,
  MapPin,
  Radar,
  Upload,
} from 'lucide-react';
import { api } from '../services/api';
import { useVillage } from '../hooks/useVillageContext';
import { WATER_IMAGES } from '../constants/waterImages';
import { FloatingCard } from '../components/animations/FloatingCard';
import { FloatingText } from '../components/animations/FloatingText';
import { GlowButton } from '../components/animations/GlowButton';
import { AquaLocateMap } from '../maps/AquaLocateMap';
import { getMockAquaLocate } from '../services/mockData';
import {
  AquaLocateAnalysisResponse,
  AquaLocateCellProperties,
} from '../types/api';

const DEFAULT_AREA_KM = 1.0;

export const LocatePage: React.FC = () => {
  const { selectedVillage } = useVillage();

  // Coordinates
  const [locationName, setLocationName] = useState('Srikakulam Survey Zone');
  const [latitude, setLatitude] = useState('18.2911');
  const [longitude, setLongitude] = useState('83.8410');

  // Analysis Result
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AquaLocateAnalysisResponse | null>(null);
  const [selectedCell, setSelectedCell] = useState<AquaLocateCellProperties | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recentAnalyses, setRecentAnalyses] = useState<any[]>([]);

  // CSV Import State
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);
  const [csvSuccess, setCsvSuccess] = useState<string | null>(null);

  // Load initial analysis on mount
  useEffect(() => {
    setAnalysis(getMockAquaLocate(18.3321, 83.8712, DEFAULT_AREA_KM));
    api
      .listAquaLocateAnalyses(10)
      .then((items) => {
        setRecentAnalyses(items);
        if (items && items.length > 0) {
          api.getAquaLocateResult(items[0].id).then(setAnalysis).catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  // Update default coordinates when selected village changes
  useEffect(() => {
    if (selectedVillage && selectedVillage.location) {
      setLatitude(selectedVillage.location.latitude.toFixed(4));
      setLongitude(selectedVillage.location.longitude.toFixed(4));
      setLocationName(`${selectedVillage.name} Area`);
    }
  }, [selectedVillage]);

  // Run AquaLocate grid analysis for any lat/lon
  const runAnalysis = useCallback(
    async (latVal: string, lonVal: string, nameVal: string) => {
      setAnalyzing(true);
      setError(null);
      setSelectedCell(null);

      try {
        const fd = new FormData();
        fd.append('latitude', latVal);
        fd.append('longitude', lonVal);
        fd.append('area_km', String(DEFAULT_AREA_KM));
        fd.append('location_name', nameVal);
        if (selectedVillage) {
          fd.append('village_id', String(selectedVillage.id));
        }
        const res = await api.analyzeAquaLocate(fd);
        setAnalysis(res);
        api.listAquaLocateAnalyses(10).then(setRecentAnalyses);
      } catch (err: any) {
        setError(err.message || 'Groundwater potential analysis failed.');
      } finally {
        setAnalyzing(false);
      }
    },
    [selectedVillage]
  );

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAnalysis(latitude, longitude, locationName);
  };

  // Touching/clicking ANY spot on the Leaflet map generates the grid structure immediately
  const handleMapClick = useCallback(
    (lat: number, lon: number) => {
      const latStr = lat.toFixed(6);
      const lonStr = lon.toFixed(6);
      const label = `Pinned (${lat.toFixed(4)}°N, ${lon.toFixed(4)}°E)`;
      setLatitude(latStr);
      setLongitude(lonStr);
      setLocationName(label);
      runAnalysis(latStr, lonStr, label);
    },
    [runAnalysis]
  );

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

  const centerCoords = useMemo<[number, number]>(
    () => [parseFloat(latitude) || 18.2911, parseFloat(longitude) || 83.841],
    [latitude, longitude]
  );

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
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
            <span>AQUALOCATE · INTERACTIVE LEAFLET GROUNDWATER GRID</span>
          </div>
          <FloatingText as="h2" gradient="cyan-teal" className="text-2xl sm:text-3xl font-extrabold">
            Underground Groundwater Potential Map
          </FloatingText>
          <p className="text-xs sm:text-sm text-slate-300 dark:text-[#A7BACB] leading-relaxed">
            Touch or click any place on the interactive Leaflet map to generate its groundwater potential grid structure,
            then click any colored cell to inspect elevation, slope, drainage distance, soil, and geological layer details.
          </p>
        </div>
      </div>

      {/* Main Workflow Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Location Coordinates Card */}
        <FloatingCard variant="float-1" tilt={true} className="lg:col-span-4 p-6 space-y-5">
          <form onSubmit={handleAnalyze} className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#18D6C0]" /> Site Location
              </h3>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-[#00C8E8] border border-cyan-400/30">
                Tap Map Anywhere
              </span>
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

            {error && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 p-3 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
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
              Show Grid Structure
            </GlowButton>

            <p className="text-[11px] text-slate-500 dark:text-[#A7BACB] leading-relaxed">
              Tip: Simply touch/click any location on the Leaflet map to immediately generate its interactive groundwater grid,
              or click a colored grid cell to view its exact structure popup.
            </p>
          </form>
        </FloatingCard>

        {/* Interactive Leaflet Groundwater Potential Map */}
        <FloatingCard variant="float-2" tilt={false} className="lg:col-span-8 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
                <Radar className="h-5 w-5 text-[#00C8E8] animate-spin-slow" />
                Interactive Groundwater Potential Map (Leaflet)
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#A7BACB]">
                {analyzing
                  ? 'Computing grid structure for the selected location...'
                  : 'Click any place on the map to generate a grid, or click any cell for full details.'}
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

          <AquaLocateMap
            center={centerCoords}
            areaKm={DEFAULT_AREA_KM}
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
            pinningMode={false}
            onPinLocation={handleMapClick}
            heightClass="h-96 sm:h-[460px]"
            locationName={locationName}
          />

          {selectedCell && (
            <div className="p-4 rounded-2xl bg-white/80 dark:bg-[#071827]/90 border border-cyan-500/40 shadow-xl space-y-2 animate-entrance">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
                  <span className="h-3 w-3 rounded-md" style={{ backgroundColor: selectedCell.color }} />
                  Grid Cell #{selectedCell.cell_id} Structure:
                  <strong style={{ color: selectedCell.color }}>{selectedCell.category} Potential</strong>
                </span>
                <span className="text-xs font-black text-[#00C8E8]">{selectedCell.gwpi_score}/100</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-[#A7BACB]">{selectedCell.explanation}</p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[10px] pt-1">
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
                  <strong>{selectedCell.drainage_proximity_m}m</strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-100 dark:bg-[#102B40] text-slate-700 dark:text-[#F1F7FC]">
                  <span className="block text-slate-400">Soil:</span>
                  <strong className="truncate block">{selectedCell.soil_type}</strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-100 dark:bg-[#102B40] text-slate-700 dark:text-[#F1F7FC]">
                  <span className="block text-slate-400">Geology:</span>
                  <strong className="truncate block">{selectedCell.geological_sublayer}</strong>
                </div>
              </div>
            </div>
          )}
        </FloatingCard>
      </div>

      {/* Batch CSV Importer for Wells */}
      <FloatingCard variant="float-1" tilt={false} className="p-6 space-y-4">
        <form onSubmit={handleImportCsv} className="space-y-4">
          <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
            <Database className="h-4 w-4 text-[#00C8E8]" /> Import Verified Well CSV
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#A7BACB]">
            Batch import GPS-tagged groundwater observations to overlay on the interactive map.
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
            className="w-full sm:w-auto"
          >
            Upload &amp; Overlay Verified Wells
          </GlowButton>
        </form>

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
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#071827] border border-slate-200 dark:border-cyan-900/40 text-[11px] font-semibold text-slate-700 dark:text-[#A7BACB] hover:border-cyan-400 transition-colors cursor-pointer"
                >
                  {a.location_name} ({a.overall_potential_category})
                </button>
              ))}
            </div>
          </div>
        )}
      </FloatingCard>
    </div>
  );
};
