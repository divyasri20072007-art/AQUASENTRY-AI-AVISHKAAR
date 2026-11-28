import React, { useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Filter, Layers, LocateFixed, MapPin, Maximize2, ShieldAlert } from 'lucide-react';
import { Village } from '../types/api';
import { useTheme } from '../hooks/useThemeContext';

interface VillageMapProps {
  villages: Village[];
  selectedVillageId: number | null;
  onSelectVillage?: (id: number) => void;
  heightClass?: string;
  showFilters?: boolean;
}

// Subcomponent to smoothly pan and zoom to selected village or district center
const MapViewController: React.FC<{ center: [number, number]; zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  React.useEffect(() => {
    map.invalidateSize();
    const timer = setTimeout(() => {
      map.invalidateSize();
      map.flyTo(center, zoom, { duration: 0.8 });
    }, 150);
    return () => clearTimeout(timer);
  }, [center, zoom, map]);
  return null;
};

// Function to generate futuristic cyan/turquoise glowing Leaflet DivIcons
function createPulsingMarker(isSelected: boolean, isDemo: boolean) {
  const outerColor = isSelected ? '#00C8E8' : isDemo ? '#F59E0B' : '#18D6C0';
  const pulseAura = isSelected ? 'animate-ping duration-1000' : 'animate-pulse duration-2000';

  const html = `
    <div class="relative flex items-center justify-center w-9 h-9 cursor-pointer group">
      <span class="absolute w-8 h-8 rounded-full opacity-60 ${pulseAura}" style="background-color: ${outerColor};"></span>
      <span class="relative flex items-center justify-center w-6 h-6 rounded-full shadow-lg border-2 border-white dark:border-[#071827] transition-transform duration-300 group-hover:scale-125" style="background-color: ${outerColor};">
        <span class="w-2.5 h-2.5 rounded-full bg-white shadow-xs"></span>
      </span>
      ${
        isSelected
          ? `<span class="absolute -top-1 -right-1 flex h-3 w-3">
               <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
               <span class="relative inline-flex rounded-full h-3 w-3 bg-[#00C8E8]"></span>
             </span>`
          : ''
      }
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-leaflet-marker',
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -20],
  });
}

// Available free tile layers with zero API key requirements
const TILE_LAYERS = {
  osm: {
    name: 'OpenStreetMap (Standard)',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
  topo: {
    name: 'OpenTopoMap (Terrain)',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: 'Map data: &copy; OpenStreetMap contributors, SRTM | Map style: &copy; OpenTopoMap',
    maxZoom: 17,
  },
};

export const VillageMap: React.FC<VillageMapProps> = ({
  villages,
  selectedVillageId,
  onSelectVillage,
  heightClass = 'h-[300px]',
  showFilters = true,
}) => {
  const { isDark } = useTheme();
  const [activeLayer, setActiveLayer] = useState<'osm' | 'topo'>('osm');
  const [filterType, setFilterType] = useState<'all' | 'real' | 'demo'>('all');

  const SRIKAKULAM_CENTER: [number, number] = [18.2949, 83.8938];

  const selected = villages.find((v) => v.id === selectedVillageId);
  const targetCenter: [number, number] =
    selected && selected.location?.latitude && selected.location?.longitude
      ? [selected.location.latitude, selected.location.longitude]
      : SRIKAKULAM_CENTER;

  // Filter villages based on active chip
  const filteredVillages = villages.filter((v) => {
    if (!v || !v.location) return false;
    if (filterType === 'real') return !v.is_demo_scenario;
    if (filterType === 'demo') return v.is_demo_scenario;
    return true;
  });

  const selectedLayer = TILE_LAYERS[activeLayer];

  return (
    <div className="space-y-2 w-full flex flex-col h-full min-h-[300px]">
      {/* Map Control Bar (Filters, Re-center, Layer Switcher) */}
      {showFilters && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-[#00C8E8]" />
            <span className="font-bold text-slate-500 dark:text-[#A7BACB] text-[11px] mr-1">Filter:</span>
            <button
              onClick={() => setFilterType('all')}
              className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                filterType === 'all'
                  ? 'bg-[#00C8E8] text-[#071827] shadow-xs'
                  : 'bg-slate-200/80 dark:bg-[#102B40] text-slate-700 dark:text-[#A7BACB] hover:bg-slate-300 dark:hover:bg-[#163854]'
              }`}
            >
              All ({villages.length})
            </button>
            <button
              onClick={() => setFilterType('real')}
              className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                filterType === 'real'
                  ? 'bg-teal-500 text-white shadow-xs'
                  : 'bg-slate-200/80 dark:bg-[#102B40] text-slate-700 dark:text-[#A7BACB] hover:bg-slate-300 dark:hover:bg-[#163854]'
              }`}
            >
              Verified LGD
            </button>
            <button
              onClick={() => setFilterType('demo')}
              className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                filterType === 'demo'
                  ? 'bg-amber-500 text-[#071827] shadow-xs'
                  : 'bg-slate-200/80 dark:bg-[#102B40] text-slate-700 dark:text-[#A7BACB] hover:bg-slate-300 dark:hover:bg-[#163854]'
              }`}
            >
              Simulated Demos
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveLayer(activeLayer === 'osm' ? 'topo' : 'osm')}
              title="Toggle Tile Style"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-200/80 dark:bg-[#102B40] text-slate-700 dark:text-[#A7BACB] hover:text-[#00C8E8] text-[11px] font-semibold border border-slate-300/60 dark:border-cyan-900/40 cursor-pointer transition"
            >
              <Layers className="h-3.5 w-3.5 text-[#00C8E8]" />
              <span>{activeLayer === 'osm' ? 'OSM Map' : 'Terrain'}</span>
            </button>

            {selected && (
              <button
                onClick={() => onSelectVillage && onSelectVillage(villages[0]?.id)}
                title="Reset to District Center"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-200/80 dark:bg-[#102B40] text-slate-700 dark:text-[#A7BACB] hover:text-[#00C8E8] text-[11px] font-semibold border border-slate-300/60 dark:border-cyan-900/40 cursor-pointer transition"
              >
                <LocateFixed className="h-3.5 w-3.5 text-[#00C8E8]" />
                <span className="hidden sm:inline">District</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Map Container */}
      <div
        className={`w-full ${heightClass} min-h-[280px] rounded-2xl overflow-hidden border border-slate-200/80 dark:border-cyan-900/50 bg-[#071827] shadow-inner relative transition-colors ${
          isDark ? 'aquasentry-dark-tiles' : ''
        }`}
        style={{ minHeight: '280px', height: heightClass && heightClass !== 'h-full' ? undefined : '300px' }}
      >
        <MapContainer
          center={targetCenter}
          zoom={10}
          scrollWheelZoom={true}
          className="h-full w-full"
          style={{ height: '100%', minHeight: '280px', width: '100%' }}
        >
          <MapViewController center={targetCenter} zoom={selected ? 12 : 10} />

          <TileLayer
            attribution={selectedLayer.attribution}
            url={selectedLayer.url}
            maxZoom={selectedLayer.maxZoom}
          />

          {filteredVillages.map((v) => {
            const isSelected = v.id === selectedVillageId;
            const markerIcon = createPulsingMarker(isSelected, v.is_demo_scenario);

            return (
              <Marker
                key={v.id}
                position={[v.location.latitude, v.location.longitude]}
                icon={markerIcon}
                eventHandlers={{
                  click: () => onSelectVillage && onSelectVillage(v.id),
                }}
              >
                <Popup className="aquasentry-popup">
                  <div className="text-xs space-y-2 p-1.5 min-w-[220px]">
                    <div className="flex items-center justify-between border-b pb-1.5 border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-[#00C8E8]" />
                        <span className="font-extrabold text-slate-900 dark:text-[#F1F7FC] text-sm">
                          {v.name}
                        </span>
                      </div>
                      {v.is_demo_scenario ? (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 border border-amber-400">
                          DEMO
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200">
                          VERIFIED
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 text-slate-600 dark:text-slate-300 text-[11px]">
                      <p>
                        <strong className="text-slate-700 dark:text-slate-200">Mandal:</strong> {v.location.mandal},{' '}
                        {v.location.district}
                      </p>
                      <p>
                        <strong className="text-slate-700 dark:text-slate-200">Coordinates:</strong>{' '}
                        {v.location.latitude.toFixed(4)}° N, {v.location.longitude.toFixed(4)}° E
                      </p>
                      {v.population && (
                        <p>
                          <strong className="text-slate-700 dark:text-slate-200">Population:</strong>{' '}
                          {v.population.toLocaleString()} residents
                        </p>
                      )}
                      {v.primary_water_source && (
                        <p>
                          <strong className="text-slate-700 dark:text-slate-200">Primary Source:</strong>{' '}
                          {v.primary_water_source}
                        </p>
                      )}
                    </div>

                    <div className="pt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-sky-700 dark:text-[#00C8E8]">
                      <span>Source: {v.location.coordinate_source}</span>
                    </div>

                    <button
                      onClick={() => onSelectVillage && onSelectVillage(v.id)}
                      className={`w-full mt-1.5 py-1.5 px-3 rounded-xl font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5 ${
                        isSelected
                          ? 'bg-[#00C8E8] text-[#071827] shadow-sm'
                          : 'bg-sky-600 hover:bg-sky-500 text-white shadow-xs'
                      }`}
                    >
                      {isSelected ? '✓ Currently Selected Village' : 'Focus Village Intelligence'}
                    </button>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
};
