import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CloudRain,
  Cpu,
  Info,
  Loader2,
  Play,
  Waves,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';
import { useVillage } from '../hooks/useVillageContext';
import { useTheme } from '../hooks/useThemeContext';
import { ProvenanceBadge, RiskBadge } from '../components/RiskBadge';
import { PredictionResult } from '../types/api';
import { WATER_IMAGES } from '../constants/waterImages';
import { FloatingCard } from '../components/animations/FloatingCard';
import { FloatingText } from '../components/animations/FloatingText';
import { GlowButton } from '../components/animations/GlowButton';
import { RainCloudVisual } from '../components/visuals/RainCloudVisual';
import { GroundwaterAquiferVisual } from '../components/visuals/GroundwaterAquiferVisual';

export const PredictPage: React.FC = () => {
  const { selectedVillageId, selectedVillage } = useVillage();
  const { isDark } = useTheme();
  const [forecastDays, setForecastDays] = useState(7);
  const [dailyDemand, setDailyDemand] = useState('75000');
  const [dailySupply, setDailySupply] = useState('60000');
  const [availableStorage, setAvailableStorage] = useState('45000');
  const [totalCapacity, setTotalCapacity] = useState('80000');
  const [useCachedWeather, setUseCachedWeather] = useState(true);
  const [assumeDryExtended, setAssumeDryExtended] = useState(false);

  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);

  useEffect(() => {
    if (!selectedVillageId) return;
    api
      .getLatestPrediction(selectedVillageId)
      .then((res) => {
        if (res && (res.status === 'AVAILABLE' || res.prediction_id)) {
          setResult(res);
        } else {
          setResult(null);
        }
      })
      .catch(() => setResult(null));
  }, [selectedVillageId]);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVillageId) return;
    setRunning(true);
    setError(null);
    try {
      const payload: any = {
        village_id: selectedVillageId,
        forecast_days: forecastDays,
        use_cached_weather_if_offline: useCachedWeather,
        assume_dry_extended_scenario: assumeDryExtended,
        try_ml_if_eligible: true,
      };
      if (!selectedVillage?.is_demo_scenario) {
        if (dailyDemand) payload.daily_demand_liters = Number(dailyDemand);
        if (dailySupply) payload.daily_supply_liters = Number(dailySupply);
        if (availableStorage) payload.available_storage_liters = Number(availableStorage);
        if (totalCapacity) payload.total_capacity_liters = Number(totalCapacity);
      }

      const res = await api.runPrediction(payload);
      setResult(res);
    } catch (err: any) {
      setError(err.message || 'Prediction failed');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Floating Header Banner with Real Monsoon Rainfall Imagery */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-cyan-900/40 p-6 sm:p-8 shadow-2xl transition-all duration-300 hover:border-cyan-400/50">
        <div className="absolute inset-0 z-0">
          <img
            src={WATER_IMAGES.monsoonRain}
            alt="Monsoon rain and cloudscape"
            className="w-full h-full object-cover object-center filter saturate-110 animate-image-float"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900/95 via-slate-900/85 to-[#071827]/80 dark:from-[#071827]/98 dark:via-[#091F35]/92 dark:to-[#071827]/85 backdrop-blur-[2px]" />
        </div>

        <div className="relative z-10 max-w-3xl space-y-2 text-white">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#18D6C0]/20 text-[#18D6C0] text-xs font-bold border border-teal-400/30 animate-badge-bob">
            <CloudRain className="h-3.5 w-3.5" />
            <span>OPTION 2 · INDEPENDENT DATA-DRIVEN WATER BALANCE MODE</span>
          </div>
          <FloatingText as="h2" gradient="cyan-teal" className="text-2xl sm:text-3xl font-extrabold">
            AquaPredict — Water Shortage Prediction
          </FloatingText>
          <p className="text-xs sm:text-sm text-slate-300 dark:text-[#A7BACB] leading-relaxed">
            Runs completely independently without requiring any photograph. Integrates real-time Open-Meteo weather
            forecasts, dated groundwater observations (m bgl), and village supply-demand balance.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Controls (Float 1) */}
        <FloatingCard variant="float-1" tilt={true} className="lg:col-span-4 p-6 space-y-4">
          <form onSubmit={handleRun} className="space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <CloudRain className="h-4 w-4 text-[#18D6C0]" /> Forecast &amp; Village Balance
            </h3>

            <div>
              <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1.5">
                <span>Forecast Horizon</span>
                <span className="text-[#00C8E8] font-extrabold animate-float-text">{forecastDays} days</span>
              </div>
              <input
                type="range"
                min={1}
                max={30}
                value={forecastDays}
                onChange={(e) => setForecastDays(Number(e.target.value))}
                className="w-full accent-[#00C8E8] cursor-pointer"
              />
              {forecastDays > 16 && (
                <p className="text-[11px] text-amber-800 dark:text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-2xl p-2.5 mt-2 leading-relaxed animate-entrance">
                  Open-Meteo provides actual weather forecasts up to 16 days. Days 17–{forecastDays} will be transparently
                  labeled as an <strong>ASSUMPTION-BASED SCENARIO</strong>, not a weather forecast.
                </p>
              )}
            </div>

            {!selectedVillage?.is_demo_scenario ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                    Daily Demand (L/day)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={dailyDemand}
                    onChange={(e) => setDailyDemand(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                    Daily Supply (L/day)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={dailySupply}
                    onChange={(e) => setDailySupply(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                      Available Storage (L)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={availableStorage}
                      onChange={(e) => setAvailableStorage(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                      Total Capacity (L)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={totalCapacity}
                      onChange={(e) => setTotalCapacity(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-200">
                Loaded with demo parameters for <strong>{selectedVillage.name}</strong>.
              </div>
            )}

            <div className="space-y-2 text-xs text-slate-700 dark:text-[#A7BACB]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useCachedWeather}
                  onChange={(e) => setUseCachedWeather(e.target.checked)}
                  className="rounded accent-[#00C8E8]"
                />
                <span>Allow cached/CSV weather if Open-Meteo is offline</span>
              </label>
              {forecastDays > 16 && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={assumeDryExtended}
                    onChange={(e) => setAssumeDryExtended(e.target.checked)}
                    className="rounded accent-[#00C8E8]"
                  />
                  <span>Assume 0 mm rainfall in extended scenario (Days 17+)</span>
                </label>
              )}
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
              loading={running}
              icon={<Play className="h-4 w-4" />}
              className="w-full"
            >
              Run Shortage Prediction
            </GlowButton>
          </form>
        </FloatingCard>

        {/* Prediction Results Display (Float 2) */}
        <div className="lg:col-span-8 space-y-4">
          {result ? (
            <FloatingCard variant="float-2" tilt={true} className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <FloatingText as="h3" gradient="cyan-teal" className="text-base sm:text-lg font-bold">
                    {result.village_name} — {result.forecast_horizon_days}-Day Shortage Outlook
                  </FloatingText>
                  <p className="text-xs text-slate-500 dark:text-[#A7BACB]">
                    {result.method_used} · Heuristic Stress Score
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <RiskBadge category={result.risk_category} size="lg" />
                  <span className="text-lg font-extrabold text-slate-900 dark:text-[#F1F7FC] animate-float-text">
                    {result.heuristic_risk_score}
                    <span className="text-xs font-normal text-slate-400">/100</span>
                  </span>
                  <ProvenanceBadge provenance={result.is_simulated ? 'simulated_demo' : 'weather_api_forecast'} />
                </div>
              </div>

              {result.is_extended_scenario && (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5 animate-entrance">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <span>{result.horizon_note}</span>
                </div>
              )}

              {/* Water Balance Summary Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40">
                  <span className="text-[11px] text-slate-500 dark:text-[#A7BACB] block">Daily Net Deficit</span>
                  <span
                    className={`text-sm font-bold animate-float-text ${
                      (result.water_balance?.supply_demand_gap_liters_per_day ?? 0) < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {result.water_balance?.supply_demand_gap_liters_per_day !== null &&
                    result.water_balance?.supply_demand_gap_liters_per_day !== undefined
                      ? `${result.water_balance.supply_demand_gap_liters_per_day.toLocaleString()} L/d`
                      : 'N/A'}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40">
                  <span className="text-[11px] text-slate-500 dark:text-[#A7BACB] block">Storage Buffer</span>
                  <span className="text-sm font-bold text-slate-900 dark:text-[#F1F7FC] animate-float-text">
                    {result.water_balance?.storage_days_remaining !== null &&
                    result.water_balance?.storage_days_remaining !== undefined
                      ? `${result.water_balance.storage_days_remaining} days`
                      : 'Adequate'}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40">
                  <span className="text-[11px] text-slate-500 dark:text-[#A7BACB] block">14d Rain / Forecast</span>
                  <span className="text-sm font-bold text-slate-900 dark:text-[#F1F7FC]">
                    {result.climate_and_groundwater?.rainfall_recent_14d_mm ?? 'N/A'} /{' '}
                    {result.climate_and_groundwater?.rainfall_forecast_mm ?? 'N/A'} mm
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40">
                  <span className="text-[11px] text-slate-500 dark:text-[#A7BACB] block">Data Confidence</span>
                  <span className="text-sm font-bold text-[#00C8E8]">{result.data_confidence}</span>
                </div>
              </div>

              {/* Day-by-Day Forecast Chart */}
              <div className="h-72 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={result.forecast_series} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a5f' : '#e2e8f0'} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: isDark ? '#A7BACB' : '#64748b' }} />
                    <YAxis yAxisId="storage" tick={{ fontSize: 11, fill: isDark ? '#A7BACB' : '#64748b' }} />
                    <YAxis yAxisId="rain" orientation="right" tick={{ fontSize: 11, fill: isDark ? '#A7BACB' : '#64748b' }} />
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
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      yAxisId="rain"
                      dataKey="rainfall_mm"
                      name="Rainfall (mm)"
                      fill={isDark ? '#18D6C0' : '#0d9488'}
                      radius={[4, 4, 0, 0]}
                    />
                    <Line
                      yAxisId="storage"
                      type="monotone"
                      dataKey="projected_storage_liters"
                      name="Projected Storage (L)"
                      stroke={isDark ? '#00C8E8' : '#0369a1'}
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              {/* Hydro-Meteorological Interactive Visuals */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2">
                <div className="md:col-span-4 rounded-2xl border border-slate-200/80 dark:border-cyan-900/40 bg-slate-50/70 dark:bg-[#071827]/70 p-3 flex flex-col items-center justify-center">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-[#A7BACB] mb-1">
                    Atmospheric Inflow Simulation
                  </span>
                  <RainCloudVisual rainfallMm={result.climate_and_groundwater?.rainfall_forecast_mm ?? 12} />
                </div>
                <div className="md:col-span-8">
                  <GroundwaterAquiferVisual
                    waterLevelMbgl={result.climate_and_groundwater?.groundwater_latest_mbgl ?? 6.4}
                    trend={
                      result.climate_and_groundwater?.groundwater_trend_mbgl_change !== undefined &&
                      result.climate_and_groundwater?.groundwater_trend_mbgl_change !== null
                        ? result.climate_and_groundwater.groundwater_trend_mbgl_change > 0
                          ? 'recharging'
                          : result.climate_and_groundwater.groundwater_trend_mbgl_change < 0
                          ? 'depleting'
                          : 'stable'
                        : 'stable'
                    }
                  />
                </div>
              </div>

              {/* Freshness & ML Diagnostics */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40 space-y-1.5">
                  <p className="font-bold text-slate-800 dark:text-[#F1F7FC] flex items-center gap-1.5">
                    <Info className="h-4 w-4 text-[#00C8E8]" /> Data Freshness Auditing
                  </p>
                  <p className="text-slate-600 dark:text-[#A7BACB]">
                    Historical Rain Latest: {result.data_freshness?.historical_rainfall_latest || 'Missing'}
                  </p>
                  <p className="text-slate-600 dark:text-[#A7BACB]">
                    Forecast Rain End: {result.data_freshness?.forecast_rainfall_end || 'Missing'}
                  </p>
                  <p className="text-slate-600 dark:text-[#A7BACB]">
                    Groundwater Observation: {result.data_freshness?.groundwater_latest || 'Missing'}{' '}
                    {result.data_freshness?.groundwater_days_old !== null &&
                    result.data_freshness?.groundwater_days_old !== undefined
                      ? `(${result.data_freshness.groundwater_days_old}d ago)`
                      : ''}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/80 dark:border-cyan-900/40 space-y-1.5">
                  <p className="font-bold text-slate-800 dark:text-[#F1F7FC] flex items-center gap-1.5">
                    <Cpu className="h-4 w-4 text-[#18D6C0]" /> ML Model Governance
                  </p>
                  {result.missing_data?.length > 0 ? (
                    <ul className="list-disc pl-4 text-amber-700 dark:text-amber-300">
                      {result.missing_data.map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      All primary input indicators verified.
                    </p>
                  )}
                  {result.ml_status && (
                    <p className="text-slate-500 dark:text-[#A7BACB] leading-relaxed pt-1">{result.ml_status.reason}</p>
                  )}
                </div>
              </div>
            </FloatingCard>
          ) : (
            <FloatingCard variant="float-3" tilt={false} className="p-10 text-center space-y-3">
              <CloudRain className="h-10 w-10 text-slate-400 dark:text-cyan-600 mx-auto animate-float-text" />
              <h3 className="font-bold text-base text-slate-800 dark:text-[#F1F7FC]">
                No prediction computed yet for this village
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#A7BACB] max-w-md mx-auto leading-relaxed">
                Adjust the forecast horizon and village parameters on the left, then click &quot;Run Shortage Prediction&quot;
                to retrieve live Open-Meteo weather and evaluate storage resilience.
              </p>
            </FloatingCard>
          )}
        </div>
      </div>
    </div>
  );
};
