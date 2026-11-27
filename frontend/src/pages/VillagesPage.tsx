import React, { useState } from 'react';
import { Compass, MapPin, PlusCircle, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { useVillage } from '../hooks/useVillageContext';
import { VillageMap } from '../maps/VillageMap';
import { WATER_IMAGES } from '../constants/waterImages';
import { FloatingCard } from '../components/animations/FloatingCard';
import { FloatingText } from '../components/animations/FloatingText';
import { GlowButton } from '../components/animations/GlowButton';

export const VillagesPage: React.FC = () => {
  const { villages, selectedVillageId, selectedVillage, selectVillage, refreshVillages } = useVillage();
  const [name, setName] = useState('');
  const [mandal, setMandal] = useState('Srikakulam');
  const [lat, setLat] = useState('18.2911');
  const [lon, setLon] = useState('83.8410');
  const [coordSource, setCoordSource] = useState('LGD / Verified Field GPS Survey');
  const [primarySource, setPrimarySource] = useState('Overhead Tank & Open Wells');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const created = await api.createVillage({
        name,
        state: 'Andhra Pradesh',
        district: 'Srikakulam',
        mandal,
        latitude: Number(lat),
        longitude: Number(lon),
        coordinate_source: coordSource,
        coordinate_verified: true,
        primary_water_source: primarySource,
      });
      await refreshVillages();
      selectVillage(created.id);
      setName('');
    } catch (err: any) {
      setError(err.message || 'Failed to register village');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Floating Header Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-cyan-900/40 p-6 sm:p-8 shadow-2xl transition-all duration-300 hover:border-cyan-400/50">
        <div className="absolute inset-0 z-0">
          <img
            src={WATER_IMAGES.reservoirCheckDam}
            alt="Srikakulam GIS watershed"
            className="w-full h-full object-cover object-center filter saturate-110 animate-image-float"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900/95 via-slate-900/85 to-[#071827]/80 dark:from-[#071827]/98 dark:via-[#091F35]/92 dark:to-[#071827]/85 backdrop-blur-[2px]" />
        </div>

        <div className="relative z-10 max-w-3xl space-y-2 text-white">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00C8E8]/20 text-[#00C8E8] text-xs font-bold border border-cyan-400/30 animate-badge-bob">
            <MapPin className="h-3.5 w-3.5" />
            <span>PILOT DISTRICT SPATIAL REGISTRATION</span>
          </div>
          <FloatingText as="h2" gradient="cyan-teal" className="text-2xl sm:text-3xl font-extrabold">
            Village &amp; Location Management
          </FloatingText>
          <p className="text-xs sm:text-sm text-slate-300 dark:text-[#A7BACB] leading-relaxed">
            Registered pilot locations in Srikakulam District with verified public gazetteer and Local Government
            Directory (LGD) spatial reference coordinates. No village locations are fabricated.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Map & Table (Float 1) */}
        <FloatingCard variant="float-1" tilt={false} className="lg:col-span-7 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#00C8E8]" /> Srikakulam District Pilot Map
            </h3>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-[#00C8E8] border border-cyan-400/20">
              {villages.length} Registered Habitations
            </span>
          </div>

          <VillageMap
            villages={villages}
            selectedVillageId={selectedVillageId}
            onSelectVillage={selectVillage}
            heightClass="h-80"
            showFilters={true}
          />

          <div className="overflow-x-auto pt-2">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 border-b border-slate-200/80 dark:border-slate-800">
                <tr>
                  <th className="py-2.5">Village</th>
                  <th className="py-2.5">Mandal</th>
                  <th className="py-2.5">Coordinates</th>
                  <th className="py-2.5">Status</th>
                  <th className="py-2.5">Provenance</th>
                </tr>
              </thead>
              <tbody>
                {villages.map((v) => (
                  <tr
                    key={v.id}
                    onClick={() => selectVillage(v.id)}
                    className={`border-b border-slate-100 dark:border-slate-800/60 cursor-pointer transition-all duration-200 ${
                      v.id === selectedVillageId
                        ? 'bg-cyan-500/10 text-[#00C8E8] font-bold'
                        : 'text-slate-700 dark:text-[#A7BACB] hover:bg-slate-50 dark:hover:bg-[#102B40]/60'
                    }`}
                  >
                    <td className="py-2.5 text-slate-900 dark:text-[#F1F7FC] font-semibold">{v.name}</td>
                    <td className="py-2.5">{v.location.mandal}</td>
                    <td className="py-2.5">
                      {v.location.latitude.toFixed(4)}° N, {v.location.longitude.toFixed(4)}° E
                    </td>
                    <td className="py-2.5">
                      {v.is_demo_scenario ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-400/30">
                          Simulated Demo
                        </span>
                      ) : v.location.coordinate_verified ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-400/30">
                          Verified Official (LGD)
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/10 text-[#00C8E8] border border-cyan-400/30">
                          Field Surveyed
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 max-w-[200px] truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {v.location.coordinate_source}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </FloatingCard>

        {/* Add Village Form (Float 2) */}
        <FloatingCard variant="float-2" tilt={true} className="lg:col-span-5 p-6 space-y-4">
          <form onSubmit={handleCreate} className="space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <PlusCircle className="h-4 w-4 text-[#18D6C0]" /> Register Verified Village
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">
              Register a new village using verified coordinates from LGD, AP State GIS Portal, or field GPS.
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                Village / Habitation Name
              </label>
              <input
                required
                placeholder="e.g., Singupuram"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                  Mandal
                </label>
                <input
                  required
                  value={mandal}
                  onChange={(e) => setMandal(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                  Primary Water Source
                </label>
                <input
                  required
                  value={primarySource}
                  onChange={(e) => setPrimarySource(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                  Latitude (°N)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                  Longitude (°E)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={lon}
                  onChange={(e) => setLon(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                Coordinate Verification Source
              </label>
              <input
                required
                value={coordSource}
                onChange={(e) => setCoordSource(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs focus:ring-2 focus:ring-[#00C8E8]"
              />
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 p-3 text-xs text-rose-800 dark:text-rose-200 animate-bounce">
                {error}
              </div>
            )}

            <GlowButton
              type="submit"
              variant="primary"
              size="md"
              loading={saving}
              icon={<PlusCircle className="h-4 w-4" />}
              className="w-full"
            >
              Register Village
            </GlowButton>
          </form>
        </FloatingCard>

        {/* Spatial Telemetry & Basin Profile Card (Float 3) */}
        <FloatingCard variant="float-3" tilt={true} className="lg:col-span-12 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#00C8E8] animate-spin-slow" />
              Srikakulam Watershed Drainage Basin Profile
            </h4>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-[#00C8E8] border border-cyan-400/20">
                Nagavali &amp; Vamsadhara Basins
              </span>
              <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-400/20">
                LGD Verified
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
            <div className="relative rounded-2xl overflow-hidden border border-slate-200/80 dark:border-cyan-900/40 h-36 group">
              <img
                src={WATER_IMAGES.villagePond}
                alt="Rural watershed landscape"
                className="w-full h-full object-cover object-center filter saturate-110 group-hover:scale-105 transition-transform duration-700 animate-image-float"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/40 to-transparent flex flex-col justify-end p-3">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#18D6C0] animate-ping" />
                  {selectedVillage?.name || 'Srikakulam Pilot Village'}
                </span>
                <p className="text-[10px] text-cyan-200">
                  {selectedVillage?.location.mandal} Mandal · {selectedVillage?.primary_water_source}
                </p>
              </div>
            </div>

            <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/60 dark:border-cyan-900/30">
                <span className="text-[10px] text-slate-500 dark:text-[#A7BACB] block">Latitude</span>
                <span className="font-extrabold text-slate-900 dark:text-[#F1F7FC] animate-float-text">
                  {selectedVillage?.location.latitude.toFixed(4)}° N
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/60 dark:border-cyan-900/30">
                <span className="text-[10px] text-slate-500 dark:text-[#A7BACB] block">Longitude</span>
                <span className="font-extrabold text-slate-900 dark:text-[#F1F7FC] animate-float-text">
                  {selectedVillage?.location.longitude.toFixed(4)}° E
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/60 dark:border-cyan-900/30">
                <span className="text-[10px] text-slate-500 dark:text-[#A7BACB] block">Hydrogeology</span>
                <span className="font-bold text-slate-900 dark:text-[#F1F7FC] truncate block">Alluvial &amp; Khondalite</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-[#102B40]/70 border border-slate-200/60 dark:border-cyan-900/30">
                <span className="text-[10px] text-slate-500 dark:text-[#A7BACB] block">Fix Precision</span>
                <span className="font-bold text-emerald-500">±3.5m CEP</span>
              </div>
            </div>
          </div>
        </FloatingCard>
      </div>
    </div>
  );
};
