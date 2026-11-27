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

const VillageContext = createContext<VillageContextValue | undefined>(undefined);

export const VillageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [villages, setVillages] = useState<Village[]>([]);
  const [selectedVillageId, setSelectedVillageId] = useState<number | null>(null);
  const [loadingVillages, setLoadingVillages] = useState(true);
  const [errorVillages, setErrorVillages] = useState<string | null>(null);

  const refreshVillages = useCallback(async () => {
    setLoadingVillages(true);
    setErrorVillages(null);
    try {
      const data: Village[] = await api.getVillages();
      setVillages(data);
      setSelectedVillageId((prev) => {
        if (prev && data.some((v) => v.id === prev)) return prev;
        return data.length > 0 ? data[0].id : null;
      });
    } catch (err: any) {
      setErrorVillages(err.message || 'Failed to load villages');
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
