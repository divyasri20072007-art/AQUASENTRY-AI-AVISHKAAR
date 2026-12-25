import React, { useEffect, useState } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { v2Api } from '../services/v2Api';

interface DistrictFilterBarProps {
  value: string;
  onChange: (district: string) => void;
  showHierarchy?: boolean;
  onMandalChange?: (mandal: string) => void;
  onRefresh?: () => void;
  loading?: boolean;
  extra?: React.ReactNode;
}

export const DistrictFilterBar: React.FC<DistrictFilterBarProps> = ({
  value,
  onChange,
  showHierarchy = true,
  onMandalChange,
  onRefresh,
  loading = false,
  extra,
}) => {
  const [districts, setDistricts] = useState<string[]>([]);
  const [mandals, setMandals] = useState<string[]>([]);
  const [mandal, setMandal] = useState('');
  const [villages, setVillages] = useState<Array<{ id: number; village_name: string }>>([]);
  const [village, setVillage] = useState('');

  useEffect(() => {
    v2Api
      .getDistricts()
      .then((rows) => setDistricts(rows.map((r) => r.district_name)))
      .catch(() => setDistricts([]));
  }, []);

  useEffect(() => {
    setMandal('');
    setVillage('');
    setVillages([]);
    if (!showHierarchy || !value) {
      setMandals([]);
      return;
    }
    v2Api
      .getMandals(value)
      .then((rows) => setMandals(rows.map((r) => r.mandal_name)))
      .catch(() => setMandals([]));
  }, [value, showHierarchy]);

  useEffect(() => {
    setVillage('');
    if (!showHierarchy || !value || !mandal) {
      setVillages([]);
      return;
    }
    v2Api
      .searchVillages({ district: value, mandal, limit: 150 })
      .then((rows) => setVillages(rows.map((r) => ({ id: r.id, village_name: r.village_name }))))
      .catch(() => setVillages([]));
  }, [value, mandal, showHierarchy]);

  return (
    <div className="flex flex-wrap items-center gap-2.5 text-xs">
      <div className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2">
        <Filter className="h-3.5 w-3.5 text-cyan-500" />
        <span className="font-semibold text-slate-500 dark:text-[#A7BACB]">District (26):</span>
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="bg-transparent font-bold focus:outline-none cursor-pointer"
        >
          <option value="">All Andhra Pradesh</option>
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {showHierarchy && value && mandals.length > 0 && (
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-2.5 py-2">
          <span className="font-semibold text-slate-500 dark:text-[#A7BACB]">Mandal:</span>
          <select
            value={mandal}
            onChange={(e) => {
              setMandal(e.target.value);
              onMandalChange?.(e.target.value);
            }}
            className="bg-transparent font-semibold focus:outline-none cursor-pointer max-w-[140px]"
          >
            <option value="">All Mandals ({mandals.length})</option>
            {mandals.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      )}

      {showHierarchy && mandal && villages.length > 0 && (
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-2.5 py-2">
          <span className="font-semibold text-slate-500 dark:text-[#A7BACB]">Village:</span>
          <select
            value={village}
            onChange={(e) => setVillage(e.target.value)}
            className="bg-transparent font-semibold focus:outline-none cursor-pointer max-w-[150px]"
          >
            <option value="">All ({villages.length})</option>
            {villages.map((v) => (
              <option key={v.id} value={v.village_name}>
                {v.village_name}
              </option>
            ))}
          </select>
        </div>
      )}

      {extra}
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2 font-bold hover:border-cyan-400 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      )}
    </div>
  );
};
