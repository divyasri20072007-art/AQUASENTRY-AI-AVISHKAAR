import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  Droplets,
  MapPin,
  Search,
  Sprout,
  Waves,
} from 'lucide-react';
import { useVillage } from '../../hooks/useVillageContext';
import { usePortal } from '../../hooks/usePortalContext';
import { cropNameLabel, getT, rainfallTextSimple } from '../../i18n/translations';
import { portalApi } from '../../services/portalApi';
import { v2Api } from '../../services/v2Api';
import { v3Api } from '../../services/v3Api';
import { DataLabelBadge } from '../../components/DataLabelBadge';

interface VillageSuggestion {
  id: number;
  village_name: string;
  mandal_name: string;
  district_name: string;
  latitude: number | null;
  longitude: number | null;
}

function buildTeluguReason(crop: any, inputs: any, tankFill: number | null): string {
  const sm = inputs?.soil_moisture_30cm_pct;
  const parts: string[] = [];
  if (sm != null) {
    if (sm < 25 && crop.water_req_mm <= 450) {
      parts.push(`నేల తేమ తక్కువగా (${sm}%) ఉన్నందున తక్కువ నీటితో పండే ఈ పంట ఉత్తమం.`);
    } else if (sm < 25 && crop.water_req_mm >= 750) {
      parts.push(`నేల తేమ తక్కువగా (${sm}%) ఉన్నందున ఈ అధిక నీటి పంటకు ప్రమాదం ఎక్కువ.`);
    } else if (sm < 50 && crop.water_req_mm <= 650) {
      parts.push(`మధ్యస్థ నేల తేమ (${sm}%) ఈ పంటకు బాగా సరిపోతుంది.`);
    } else if (sm >= 50) {
      parts.push(`మంచి నేల తేమ (${sm}%) అందుబాటులో ఉన్నందున ఈ పంటను పెంచవచ్చు.`);
    }
  }
  if (tankFill != null) {
    if (tankFill < 35 && crop.water_req_mm <= 500) {
      parts.push(`చెరువుల నిల్వ తక్కువగా (${tankFill}%) ఉన్నందున నీటి పొదుపు పంటలు సురక్షితం.`);
    } else if (tankFill >= 50 && crop.water_req_mm >= 650) {
      parts.push(`చెరువులలో మంచి నీరు (${tankFill}%) ఉన్నందున సాగు నీటికి అనుకూలం.`);
    }
  }
  if (inputs?.soil_texture) {
    parts.push(`జిల్లా నేల రకం: ${inputs.soil_texture}.`);
  }
  return parts.join(' ') || `అంచనా నీటి అవసరం సుమారు ${crop.water_req_mm} మి.మీ.`;
}

export const CitizenAquaAgriPage: React.FC = () => {
  const { selectedVillage, selectedVillageId } = useVillage();
  const { language } = usePortal();
  const t = getT(language);

  // Village search state (all 18,026 real AP villages)
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<VillageSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [chosenVillage, setChosenVillage] = useState<{
    name: string;
    mandal: string;
    district: string;
  } | null>(null);

  // Water + crop recommendation state for chosen village/district
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [advisorError, setAdvisorError] = useState<string | null>(null);
  const [waterSnap, setWaterSnap] = useState<{
    rain30d: number | null;
    tankFill: number | null;
    tankCount: number | null;
    resFill: number | null;
    gwDepth: number | null;
    soilMoist30: number | null;
  } | null>(null);
  const [recData, setRecData] = useState<any>(null);

  // Existing crop selector + chart state
  const [data, setData] = useState<any>(null);
  const [selectedCrop, setSelectedCrop] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load planner baseline for global selected village
  useEffect(() => {
    if (!selectedVillageId) return;
    setLoading(true);
    setError(null);
    portalApi
      .getAquaAgriPlanner(selectedVillageId)
      .then((res) => {
        setData(res);
        if (res.crops?.length) setSelectedCrop(res.crops[0].crop);
      })
      .catch((e: any) => setError(e?.message || 'Unable to load AquaAgri planner.'))
      .finally(() => setLoading(false));
  }, [selectedVillageId]);

  // Fetch water & best crops automatically for a village's district
  const analyzeVillage = async (name: string, mandal: string, district: string) => {
    setChosenVillage({ name, mandal, district });
    setQuery(`${name} (${mandal}, ${district})`);
    setShowDropdown(false);
    setAdvisorLoading(true);
    setAdvisorError(null);
    try {
      const [aw, ag, rec] = await Promise.all([
        v2Api.getAquaWaterOverview(district),
        v2Api.getAquaGroundOverview(district, 100),
        v3Api.getCropRecommendations(district),
      ]);
      setWaterSnap({
        rain30d: aw?.kpis?.rainfall_30d_mm ?? null,
        tankFill: aw?.kpis?.mi_tank_fill_pct ?? null,
        tankCount: aw?.kpis?.mi_tank_count ?? null,
        resFill: aw?.kpis?.reservoir_fill_pct ?? null,
        gwDepth: ag?.kpis?.avg_cgwb_depth_mbgl ?? null,
        soilMoist30: rec?.inputs?.soil_moisture_30cm_pct ?? null,
      });
      setRecData(rec);
    } catch (e: any) {
      setAdvisorError(e?.message || 'Unable to fetch water & crop recommendations.');
      setWaterSnap(null);
      setRecData(null);
    } finally {
      setAdvisorLoading(false);
    }
  };

  // Re-run automatically whenever the globally selected village/district changes
  useEffect(() => {
    if (selectedVillage?.location?.district) {
      analyzeVillage(
        selectedVillage.name,
        selectedVillage.location.mandal,
        selectedVillage.location.district
      );
    }
  }, [selectedVillage?.id]);

  // Live village autocomplete across 18,026 AP villages
  useEffect(() => {
    const trimmed = query.trim();
    if (!showDropdown || trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      setSearching(true);
      v2Api
        .searchVillages({ q: trimmed, limit: 8 })
        .then(setSuggestions)
        .catch(() => setSuggestions([]))
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [query, showDropdown]);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    setSearching(true);
    try {
      const hits = await v2Api.searchVillages({ q: trimmed, limit: 1 });
      if (hits.length > 0) {
        await analyzeVillage(hits[0].village_name, hits[0].mandal_name, hits[0].district_name);
      } else {
        setAdvisorError(t.noVillageMatch);
      }
    } catch (err: any) {
      setAdvisorError(err?.message || t.noVillageMatch);
    } finally {
      setSearching(false);
    }
  };

  const activeCrop = data?.crops?.find((c: any) => c.crop === selectedCrop);
  const chartData = (data?.crops || []).map((c: any) => ({
    ...c,
    displayName: cropNameLabel(c.crop, language),
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
          {t.citizenPortal} · {t.navAquaAgri}
        </p>
        <h2 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
          <Sprout className="h-6 w-6 text-emerald-500" /> {t.agriTitle}
        </h2>
        <p className="text-xs text-slate-500 dark:text-[#A7BACB]">{t.agriSubtitle}</p>
      </div>

      {/* 1. Smart Village Search → Auto-fetch Available Water + Suitable Crops & Reasons */}
      <div className="rounded-2xl p-5 bg-white/90 dark:bg-[#0D253A]/95 border border-emerald-500/40 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
            <MapPin className="h-5 w-5 text-emerald-500 shrink-0" /> {t.enterVillageTitle}
          </h3>
          <DataLabelBadge label="Model estimate" />
        </div>

        <form onSubmit={handleSearchSubmit} className="relative flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
            <input
              value={query}
              onFocus={() => setShowDropdown(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowDropdown(true);
              }}
              placeholder={t.enterVillagePlaceholder}
              className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] pl-9 pr-3 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
            {showDropdown && query.trim().length >= 2 && (
              <div className="absolute z-30 left-0 right-0 mt-1 rounded-xl border border-slate-300 dark:border-cyan-800 bg-white dark:bg-[#0B2235] shadow-xl max-h-60 overflow-y-auto text-xs">
                {searching && (
                  <p className="px-3 py-2 text-slate-500">{t.searchingVillages}</p>
                )}
                {!searching && suggestions.length === 0 && (
                  <p className="px-3 py-2 text-slate-500">{t.noVillageMatch}</p>
                )}
                {!searching &&
                  suggestions.map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => analyzeVillage(s.village_name, s.mandal_name, s.district_name)}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-500/15 border-b border-slate-200/60 dark:border-slate-800 last:border-0 cursor-pointer flex items-center justify-between gap-2"
                    >
                      <span className="font-bold">{s.village_name}</span>
                      <span className="text-[11px] text-slate-500 dark:text-[#A7BACB]">
                        {s.mandal_name}, {s.district_name}
                      </span>
                    </button>
                  ))}
              </div>
            )}
          </div>
          <button
            type="submit"
            disabled={advisorLoading}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {advisorLoading ? t.searchingVillages : t.findCropsBtn}
          </button>
        </form>

        {advisorError && (
          <div className="rounded-xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {advisorError}
          </div>
        )}

        {advisorLoading && (
          <div className="h-32 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
        )}

        {!advisorLoading && chosenVillage && waterSnap && recData && (
          <div className="space-y-4 pt-1">
            {/* Auto-fetched Available Water */}
            <div className="space-y-2">
              <p className="text-xs font-bold flex items-center gap-1.5 text-cyan-700 dark:text-[#00C8E8]">
                <Waves className="h-4 w-4" /> {t.availableWaterAt}: {chosenVillage.name} ({chosenVillage.mandal}, {chosenVillage.district})
              </p>
              <p className="text-[11px] text-slate-500 dark:text-[#A7BACB]">
                {t.waterBasisNote} <strong>{chosenVillage.district}</strong>.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40]">
                  <span className="text-slate-500">{t.rain30d}</span>
                  <p className="text-base font-extrabold">{waterSnap.rain30d != null ? `${waterSnap.rain30d} mm` : '—'}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40]">
                  <span className="text-slate-500">{t.tankStorageLbl}</span>
                  <p className="text-base font-extrabold">{waterSnap.tankFill != null ? `${waterSnap.tankFill}%` : '—'}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40]">
                  <span className="text-slate-500">{t.reservoirLbl}</span>
                  <p className="text-base font-extrabold">{waterSnap.resFill != null ? `${waterSnap.resFill}%` : '—'}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40]">
                  <span className="text-slate-500">{t.wellDepthLbl}</span>
                  <p className="text-base font-extrabold">{waterSnap.gwDepth != null ? `${waterSnap.gwDepth} m` : '—'}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40]">
                  <span className="text-slate-500">{t.soilMoistLbl}</span>
                  <p className="text-base font-extrabold">{waterSnap.soilMoist30 != null ? `${waterSnap.soilMoist30}%` : '—'}</p>
                </div>
              </div>
            </div>

            {/* Recommended Suitable Crops WITH Reasons */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <Droplets className="h-4 w-4" /> {t.recommendedCropsTitle}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {recData.recommendations.slice(0, 4).map((c: any, idx: number) => {
                  const reasonText =
                    language === 'te'
                      ? buildTeluguReason(c, recData.inputs, waterSnap.tankFill)
                      : (c.reasons || []).join(' • ') || `Estimated water need: ${c.water_req_mm} mm.`;
                  return (
                    <div
                      key={c.crop}
                      className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
                        idx === 0
                          ? 'bg-emerald-500/15 border-emerald-500/60'
                          : 'bg-slate-100/80 dark:bg-[#102B40] border-slate-200 dark:border-cyan-900/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-extrabold text-sm">{cropNameLabel(c.crop, language)}</span>
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/25 text-emerald-800 dark:text-emerald-200 font-mono font-extrabold text-[10px]">
                          {t.scoreLabel}: {c.suitability_score}
                        </span>
                      </div>
                      {idx === 0 && (
                        <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[9px] font-bold">
                          ★ {t.bestPickBadge}
                        </span>
                      )}
                      <p className="text-[11px] font-semibold text-cyan-700 dark:text-[#00C8E8]">
                        {c.water_req_mm} {language === 'te' ? 'మి.మీ.' : 'mm'} · {c.duration_days} {t.days} · {c.season}
                      </p>
                      <p className="text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed pt-1 border-t border-slate-300/60 dark:border-slate-700/70">
                        <strong>{t.reasonLabel}:</strong> {reasonText}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      {/* 2. Prominent Select a Crop Dropdown + Water Need Comparison Chart */}
      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
      ) : data && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-emerald-500/40 space-y-3">
              <h3 className="font-bold text-sm">{t.selectCropLabel}</h3>
              <select
                value={selectedCrop}
                onChange={(e) => setSelectedCrop(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2.5 text-sm font-bold cursor-pointer"
              >
                {data.crops.map((c: any) => (
                  <option key={c.crop} value={c.crop}>
                    {cropNameLabel(c.crop, language)}
                  </option>
                ))}
              </select>
              {activeCrop && (
                <div className="space-y-2 text-xs bg-slate-100/80 dark:bg-[#102B40] rounded-xl p-4">
                  <div className="flex justify-between"><span>{t.season}:</span><strong>{activeCrop.season}</strong></div>
                  <div className="flex justify-between"><span>{t.waterNeed}:</span><strong>{activeCrop.water_req_mm} {language === 'te' ? 'మి.మీ.' : 'mm'}</strong></div>
                  <div className="flex justify-between"><span>{t.duration}:</span><strong>{activeCrop.duration_days} {t.days}</strong></div>
                  <div className="flex justify-between"><span>{t.droughtTol}:</span><strong>{activeCrop.drought_tolerance}</strong></div>
                  <div className="flex justify-between"><span>{t.idealTemp}:</span><strong>{activeCrop.suitable_temp_c} °C</strong></div>
                  <div className="pt-1.5 border-t border-slate-300/60 dark:border-slate-700 text-[11px] text-slate-600 dark:text-[#A7BACB]">
                    {t.soilPref}: <strong>{activeCrop.soil}</strong>
                  </div>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300 pt-1 leading-snug">
                    {t.cropWaterGuide}
                  </p>
                </div>
              )}
            </div>

            <div className="lg:col-span-2 rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-sm">{t.seasonalWaterTitle}</h3>
                <DataLabelBadge label="Model estimate" />
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                    <XAxis dataKey="displayName" tick={{ fontSize: 10 }} interval={0} angle={-18} textAnchor="end" height={60} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="water_req_mm" fill="#10B981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-[#A7BACB] mt-2 leading-snug">{t.cropWaterGuide}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm flex items-center gap-2"><CloudRain className="h-4 w-4 text-cyan-500" /> {t.rain14d}</h3>
                <DataLabelBadge label={data.rainfall_14d_mm?.label || 'Unavailable'} />
              </div>
              <p className="text-2xl font-extrabold">
                {data.rainfall_14d_mm?.value ?? '—'} {data.rainfall_14d_mm?.value != null ? (language === 'te' ? 'మి.మీ.' : 'mm') : ''}
              </p>
              <p className="text-slate-600 dark:text-[#A7BACB] leading-relaxed">
                {rainfallTextSimple(data.rainfall_14d_mm?.value, language)}
              </p>
            </div>

            <div className="rounded-2xl p-5 bg-emerald-500/10 border border-emerald-500/30 space-y-2">
              <h3 className="font-bold text-sm flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" /> {t.farmerCropTipTitle}
              </h3>
              <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{t.farmerCropTipBody}</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
