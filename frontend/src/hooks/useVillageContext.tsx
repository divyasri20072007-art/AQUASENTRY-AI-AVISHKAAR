import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { Village } from '../types/api';

interface VillageContextValue {
  villages: Village[];
  selectedVillageId: number | null;
  selectedVillage: Village | null;
  loadingVillages: boolean;
  errorVillages: string | null;
  selectVillage: (id: number) => void;
  refreshVillages: () => Promise<void>;
  loadScenario: (scenario: 'normal_sufficient' | 'reduced_rainfall_high_demand') => Promise<number>;
}

export const INITIAL_PILOT_VILLAGES: Village[] = [
  {
    id: 1,
    name: 'Alikam',
    population: 4200,
    households: 950,
    primary_water_source: 'Overhead Water Tank & Open Wells',
    notes: 'Rural gram panchayat in Srikakulam Mandal, Srikakulam District, Andhra Pradesh.',
    is_demo_scenario: false,
    created_at: new Date().toISOString(),
    location: {
      id: 1,
      mandal: 'Srikakulam',
      district: 'Srikakulam',
      state: 'Andhra Pradesh',
      latitude: 18.3321,
      longitude: 83.8712,
      lgd_code: '581538',
      coordinate_source: 'Local Government Directory (LGD) / Srikakulam Mandal Spatial Reference',
      coordinate_verified: true,
    },
    water_resources: [
      {
        id: 1,
        village_id: 1,
        name: 'Alikam Panchayat OHT-1',
        resource_type: 'water_tank',
        capacity_liters: 60000,
        height_meters: 4.0,
        diameter_meters: 4.37,
        is_calibrated: true,
        provenance: 'Official LGD Panchayat Asset Record',
      },
    ],
  },
  {
    id: 2,
    name: 'Kallepalle',
    population: 3100,
    households: 720,
    primary_water_source: 'Coastal Open Wells & Village Pond',
    notes: 'Coastal rural habitation near Bay of Bengal in Srikakulam Mandal.',
    is_demo_scenario: false,
    created_at: new Date().toISOString(),
    location: {
      id: 2,
      mandal: 'Srikakulam',
      district: 'Srikakulam',
      state: 'Andhra Pradesh',
      latitude: 18.2541,
      longitude: 83.921,
      lgd_code: '581549',
      coordinate_source: 'Local Government Directory (LGD) / Srikakulam Mandal Spatial Reference',
      coordinate_verified: true,
    },
    water_resources: [
      {
        id: 2,
        village_id: 2,
        name: 'Kallepalle Main Storage Tank',
        resource_type: 'water_tank',
        capacity_liters: 45000,
        height_meters: 3.5,
        diameter_meters: 4.04,
        is_calibrated: true,
        provenance: 'Official LGD Panchayat Asset Record',
      },
    ],
  },
  {
    id: 3,
    name: 'Naira',
    population: 5800,
    households: 1320,
    primary_water_source: 'Open Wells & Nagavali Basin Borewells',
    notes: 'Agricultural rural village in Srikakulam Mandal.',
    is_demo_scenario: false,
    created_at: new Date().toISOString(),
    location: {
      id: 3,
      mandal: 'Srikakulam',
      district: 'Srikakulam',
      state: 'Andhra Pradesh',
      latitude: 18.351,
      longitude: 83.852,
      lgd_code: '581530',
      coordinate_source: 'Local Government Directory (LGD) / Srikakulam Mandal Spatial Reference',
      coordinate_verified: true,
    },
    water_resources: [
      {
        id: 3,
        village_id: 3,
        name: 'Naira Grama Tank',
        resource_type: 'water_tank',
        capacity_liters: 50000,
        is_calibrated: false,
        provenance: 'Official LGD Panchayat Asset Record',
      },
    ],
  },
  {
    id: 4,
    name: 'Tekkali (Mandal HQ)',
    population: 28500,
    households: 6400,
    primary_water_source: 'Borewells, Rural Piped Supply & Infiltration Gallery',
    notes: 'Semi-rural mandal headquarters with mixed domestic and institutional water demand.',
    is_demo_scenario: false,
    created_at: new Date().toISOString(),
    location: {
      id: 4,
      mandal: 'Tekkali',
      district: 'Srikakulam',
      state: 'Andhra Pradesh',
      latitude: 18.6057,
      longitude: 84.2344,
      lgd_code: '580922',
      coordinate_source: 'Local Government Directory (LGD) / Tekkali Mandal HQ Reference',
      coordinate_verified: true,
    },
    water_resources: [
      {
        id: 4,
        village_id: 4,
        name: 'Tekkali Rural Water Works Tank',
        resource_type: 'water_tank',
        capacity_liters: 120000,
        is_calibrated: true,
        provenance: 'Official LGD Panchayat Asset Record',
      },
    ],
  },
];

const VillageContext = createContext<VillageContextValue | undefined>(undefined);

export const VillageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [villages, setVillages] = useState<Village[]>(INITIAL_PILOT_VILLAGES);
  const [selectedVillageId, setSelectedVillageId] = useState<number | null>(1);
  const [loadingVillages, setLoadingVillages] = useState(false);
  const [errorVillages, setErrorVillages] = useState<string | null>(null);

  const refreshVillages = useCallback(async () => {
    setLoadingVillages(true);
    setErrorVillages(null);
    try {
      const data: Village[] = await api.getVillages();
      if (Array.isArray(data) && data.length > 0) {
        setVillages(data);
        setSelectedVillageId((prev) => {
          if (prev && data.some((v) => v.id === prev)) return prev;
          return data[0].id;
        });
      }
    } catch (err: any) {
      console.warn('Backend unavailable, using initial pilot villages:', err?.message);
      setErrorVillages(err?.message || 'Connecting to backend server...');
      // Retain INITIAL_PILOT_VILLAGES so user NEVER experiences empty village state
      setVillages((prev) => (prev.length > 0 ? prev : INITIAL_PILOT_VILLAGES));
      setSelectedVillageId((prev) => prev || 1);
    } finally {
      setLoadingVillages(false);
    }
  }, []);

  useEffect(() => {
    refreshVillages();
  }, [refreshVillages]);

  const loadScenario = useCallback(
    async (scenario: 'normal_sufficient' | 'reduced_rainfall_high_demand') => {
      const res = await api.loadDemoScenario(scenario);
      await refreshVillages();
      setSelectedVillageId(res.village_id);
      return res.village_id as number;
    },
    [refreshVillages]
  );

  const selectedVillage = villages.find((v) => v.id === selectedVillageId) || null;

  return (
    <VillageContext.Provider
      value={{
        villages,
        selectedVillageId,
        selectedVillage,
        loadingVillages,
        errorVillages,
        selectVillage: setSelectedVillageId,
        refreshVillages,
        loadScenario,
      }}
    >
      {children}
    </VillageContext.Provider>
  );
};

export function useVillage() {
  const ctx = useContext(VillageContext);
  if (!ctx) throw new Error('useVillage must be used inside VillageProvider');
  return ctx;
}
