import React, { useState } from 'react';
import { MapContainer, Marker, Polygon, Popup, Rectangle, TileLayer, Tooltip as LeafletTooltip, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Eye, Layers, MapPin, Sliders, Target, CheckCircle2, Droplets } from 'lucide-react';
import { useTheme } from '../hooks/useThemeContext';
import { AquaLocateCellProperties, AquaLocateVerifiedWell } from '../types/api';

interface AquaLocateMapProps {
  center: [number, number];
  areaKm?: number;
  boundingBox?: {
    min_latitude: number;
    max_latitude: number;
    min_longitude: number;
    max_longitude: number;
  };
  geojsonGrid?: {
    type: string;
    bbox: number[];
    features: {
      type: string;
      id: string;
      geometry: {
        type: string;
        coordinates: number[][][];
      };
      properties: AquaLocateCellProperties;
    }[];
  } | null;
  selectedCell?: AquaLocateCellProperties | null;
  onSelectCell?: (cell: AquaLocateCellProperties) => void;
  verifiedWells?: AquaLocateVerifiedWell[];
  pinningMode?: boolean;
  onPinLocation?: (lat: number, lon: number) => void;
  heightClass?: string;
  locationName?: string;
}

// Controller to smoothly fly to center only when numeric coordinates actually change
const MapViewController: React.FC<{ center: [number, number]; zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  const lat = center[0];
  const lon = center[1];
  React.useEffect(() => {
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      map.flyTo([lat, lon], zoom, { duration: 0.9 });
    }
  }, [lat, lon, zoom, map]);
  return null;
};

// Map click listener — clicking anywhere on the map selects that location and builds its grid
const MapClickHandler: React.FC<{ onPinLocation?: (lat: number, lon: number) => void }> = ({
  onPinLocation,
}) => {
  useMapEvents({
    click(e) {
      if (onPinLocation) {
        onPinLocation(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      }
    },
  });
  return null;
};

// Pulsing center pin icon
function createCenterPinIcon(label: string) {
  const html = `
    <div class="relative flex items-center justify-center w-10 h-10 cursor-pointer group">
      <span class="absolute w-9 h-9 rounded-full bg-cyan-400 opacity-75 animate-ping"></span>
      <span class="relative flex items-center justify-center w-7 h-7 rounded-full shadow-2xl bg-[#00C8E8] border-2 border-white dark:border-[#071827] text-white">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m12 8 4 4-4 4M8 12h8"/></svg>
      </span>
    </div>
  `;
  return L.divIcon({
    html,
    className: 'custom-leaflet-marker',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -22],
  });
}

// Verified well observation marker
function createVerifiedWellIcon() {
  const html = `
    <div class="relative flex items-center justify-center w-8 h-8 cursor-pointer group">
      <span class="absolute w-7 h-7 rounded-full bg-amber-400 opacity-60 animate-pulse"></span>
      <span class="relative flex items-center justify-center w-5 h-5 rounded-full shadow-lg bg-amber-500 border border-white dark:border-[#071827] text-white">
        <span class="w-2 h-2 rounded-full bg-white"></span>
      </span>
    </div>
  `;
  return L.divIcon({
    html,
    className: 'custom-leaflet-marker',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -18],
  });
}

export const AquaLocateMap: React.FC<AquaLocateMapProps> = ({
  center,
  areaKm = 1.0,
  boundingBox,
  geojsonGrid,
  selectedCell,
  onSelectCell,
  verifiedWells = [],
  pinningMode = false,
  onPinLocation,
  heightClass = 'h-96 sm:h-[480px]',
  locationName = 'Target Area',
}) => {
  const { isDark } = useTheme();
  const [opacity, setOpacity] = useState(0.68);
  const [showGrid, setShowGrid] = useState(true);
  const [showBoundary, setShowBoundary] = useState(true);
  const [showWells, setShowWells] = useState(true);

  // Zoom level dynamically adjusted based on area size
  const defaultZoom = areaKm <= 1.0 ? 15 : areaKm <= 2.5 ? 14 : 13;

  return (
    <div className="relative rounded-3xl overflow-hidden border border-slate-200/80 dark:border-cyan-900/40 shadow-2xl bg-slate-900 group">
      {/* Top Map Control Bar */}
      <div className="absolute top-3 left-3 right-3 z-1000 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Left Status Badge */}
        <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-white/90 dark:bg-[#071827]/90 backdrop-blur-md border border-slate-200/80 dark:border-cyan-900/50 shadow-lg text-xs font-bold text-slate-800 dark:text-[#F1F7FC]">
          <Target className="h-3.5 w-3.5 text-[#00C8E8] animate-spin-slow" />
          <span>
            {pinningMode ? 'Tap any place on map' : `${locationName} · Interactive Grid`}
          </span>
          {geojsonGrid && (
            <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-[#00C8E8] text-[10px] font-extrabold border border-cyan-400/30">
              {geojsonGrid.features.length} Zones
            </span>
          )}
        </div>

        {/* Right Layer & Opacity Controls */}
        <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-white/90 dark:bg-[#071827]/90 backdrop-blur-md border border-slate-200/80 dark:border-cyan-900/50 shadow-lg text-xs">
          <div className="flex items-center gap-1.5 text-slate-600 dark:text-[#A7BACB]">
            <Sliders className="h-3 w-3 text-[#00C8E8]" />
            <span className="text-[10px] font-bold">Opacity:</span>
            <input
              type="range"
              min="0.1"
              max="0.95"
              step="0.05"
              value={opacity}
              onChange={(e) => setOpacity(parseFloat(e.target.value))}
              className="w-16 h-1.5 accent-[#00C8E8] rounded-lg cursor-pointer"
            />
          </div>

          <div className="h-3 w-px bg-slate-300 dark:bg-cyan-900/60" />

          <button
            onClick={() => setShowGrid(!showGrid)}
            title="Toggle Potential Grid"
            className={`p-1 rounded-lg border transition-colors ${
              showGrid
                ? 'bg-cyan-500/20 text-[#00C8E8] border-cyan-400/40'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-transparent'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Leaflet Map Container */}
      <MapContainer
        center={center}
        zoom={defaultZoom}
        className={`w-full ${heightClass} z-0 cursor-crosshair`}
        scrollWheelZoom={true}
      >
        <MapViewController center={center} zoom={defaultZoom} />
        <MapClickHandler onPinLocation={onPinLocation} />

        {/* Base TileLayer with Dark Oceanic CSS filter */}
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          maxZoom={19}
          className={
            isDark
              ? 'filter-[brightness(0.65)_invert(1)_contrast(3)_hue-rotate(200deg)_saturate(0.3)]'
              : ''
          }
        />

        {/* Survey Boundary Box */}
        {showBoundary && boundingBox && (
          <Rectangle
            bounds={[
              [boundingBox.min_latitude, boundingBox.min_longitude],
              [boundingBox.max_latitude, boundingBox.max_longitude],
            ]}
            pathOptions={{
              color: '#00C8E8',
              weight: 2,
              dashArray: '6, 6',
              fill: false,
            }}
          />
        )}

        {/* Groundwater Potential GeoJSON Grid Cells */}
        {showGrid &&
          geojsonGrid &&
          geojsonGrid.features.map((feature) => {
            const props = feature.properties;
            const isSelected = selectedCell?.cell_id === props.cell_id;
            // Coordinates in Leaflet format [lat, lon]
            const latLngCoords = feature.geometry.coordinates[0].map((coord) => [coord[1], coord[0]] as [number, number]);

            return (
              <Polygon
                key={props.cell_id}
                positions={latLngCoords}
                pathOptions={{
                  fillColor: props.color,
                  fillOpacity: isSelected ? Math.min(opacity + 0.25, 1.0) : opacity,
                  color: isSelected ? '#ffffff' : '#00C8E8',
                  weight: isSelected ? 2.5 : 0.6,
                }}
                eventHandlers={{
                  click: (ev) => {
                    L.DomEvent.stopPropagation(ev);
                    if (onSelectCell) {
                      onSelectCell(props);
                    }
                  },
                }}
              >
                <Popup className="custom-leaflet-popup">
                  <div className="p-1.5 space-y-1 text-xs font-sans text-slate-900 min-w-[200px]">
                    <p className="font-extrabold flex items-center gap-1.5" style={{ color: props.color }}>
                      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: props.color }} />
                      Zone #{props.cell_id}: {props.category}
                    </p>
                    <p className="text-[11px] font-bold text-slate-800">Potential Score: {props.gwpi_score}/100</p>
                    <p className="text-[10px] text-slate-600 leading-snug">{props.explanation}</p>
                    <div className="grid grid-cols-2 gap-1 text-[10px] pt-1 border-t border-slate-200">
                      <span><strong>Elev:</strong> {props.elevation_m} m</span>
                      <span><strong>Slope:</strong> {props.slope_degrees}°</span>
                      <span><strong>Drainage:</strong> {props.drainage_proximity_m} m</span>
                      <span><strong>Soil:</strong> {props.soil_type}</span>
                    </div>
                    <p className="text-[10px] text-slate-500"><strong>Geology:</strong> {props.geological_sublayer}</p>
                  </div>
                </Popup>
                <LeafletTooltip direction="top" offset={[0, -10]} opacity={0.95}>
                  <div className="text-xs font-sans text-slate-900 p-1">
                    <p className="font-extrabold flex items-center gap-1.5" style={{ color: props.color }}>
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: props.color }} />
                      {props.category} Potential ({props.gwpi_score}/100)
                    </p>
                    <p className="text-[10px] text-slate-600 mt-0.5">
                      Elev: {props.elevation_m}m · Slope: {props.slope_degrees}° · {props.geological_sublayer}
                    </p>
                    <p className="text-[9px] text-[#00C8E8] font-bold mt-1">Click to inspect grid structure</p>
                  </div>
                </LeafletTooltip>
              </Polygon>
            );
          })}

        {/* Center Target Marker */}
        <Marker position={center} icon={createCenterPinIcon(locationName)}>
          <Popup className="custom-leaflet-popup">
            <div className="p-2 space-y-1 text-xs">
              <p className="font-extrabold text-slate-900">{locationName}</p>
              <p className="text-[11px] text-slate-600">
                Coordinates: {center[0].toFixed(4)}°N, {center[1].toFixed(4)}°E
              </p>
              <p className="text-[10px] text-sky-600 font-bold">Selected Map Location</p>
            </div>
          </Popup>
        </Marker>

        {/* Verified Well Observation Pins */}
        {showWells &&
          verifiedWells.map((well, idx) => (
            <Marker key={idx} position={[well.latitude, well.longitude]} icon={createVerifiedWellIcon()}>
              <Popup className="custom-leaflet-popup">
                <div className="p-2 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-900 flex items-center gap-1">
                      <Droplets className="h-3.5 w-3.5 text-amber-500" />
                      {well.well_id}
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-amber-100 text-amber-800">
                      Verified
                    </span>
                  </div>
                  <p className="font-bold text-slate-800">
                    Depth to Water: <span className="text-sky-600 font-extrabold">{well.water_level_mbgl} m bgl</span>
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Observed: {well.observation_date} · {well.data_source}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Distance from Survey Center: {well.distance_km} km
                  </p>
                </div>
              </Popup>
            </Marker>
          ))}
      </MapContainer>

      {/* Mandatory Color Legend Overlay Bar */}
      <div className="absolute bottom-3 left-3 right-3 z-1000 p-3 rounded-2xl bg-white/95 dark:bg-[#071827]/95 backdrop-blur-md border border-slate-200/80 dark:border-cyan-900/50 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-[#A7BACB]">
              Groundwater Potential Legend:
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-md shadow-xs" style={{ backgroundColor: '#00509d' }} />
              <span className="text-slate-800 dark:text-[#F1F7FC]">Very High (&ge;78)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-md shadow-xs" style={{ backgroundColor: '#00C8E8' }} />
              <span className="text-slate-800 dark:text-[#F1F7FC]">High (65-77)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-md shadow-xs" style={{ backgroundColor: '#10b981' }} />
              <span className="text-slate-800 dark:text-[#F1F7FC]">Moderate (50-64)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-md shadow-xs" style={{ backgroundColor: '#fbbf24' }} />
              <span className="text-slate-800 dark:text-[#F1F7FC]">Low (35-49)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-md shadow-xs" style={{ backgroundColor: '#ef4444' }} />
              <span className="text-slate-800 dark:text-[#F1F7FC]">Very Low (&lt;35)</span>
            </div>
          </div>

          {verifiedWells.length > 0 && (
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-500">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse" />
              <span>{verifiedWells.length} Verified Wells</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
