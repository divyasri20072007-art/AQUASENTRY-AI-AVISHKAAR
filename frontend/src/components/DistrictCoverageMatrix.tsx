import React, { useEffect, useState } from 'react';
import { Check, Minus } from 'lucide-react';
import { v2Api } from '../services/v2Api';

const LAYER_LABELS: Record<string, string> = {
  D01_rain_30d: 'Rain',
  D02_reservoirs: 'Resv',
  D03_mi_tanks: 'Tank',
  D04_gw_apwrims: 'GW-D',
  D05_soil_moisture: 'SM',
  D11_14_17_env: 'Env',
  D14_23_27_rs: 'ET/NDVI',
  D21_market_prices: 'Mkt',
  D22_irrigation_cov: 'Irr',
  D24_25_station_wx: 'StnWx',
  D26_forecast: 'Fcst',
  D29_cgwb_wells: 'CGWB',
  D30_census_2011: 'Cen11',
};

export const DistrictCoverageMatrix: React.FC = () => {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    v2Api.getDistrictCoverage().then(setData).catch(() => setData(null));
  }, []);

  if (!data) {
    return <div className="h-32 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />;
  }

  const keys = Object.keys(LAYER_LABELS);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl p-4 bg-sky-50/70 dark:bg-[#0B2336] border border-sky-200 dark:border-cyan-900/50 text-xs">
        <strong>All {data.total_districts} Andhra Pradesh Districts — Live Data Coverage Matrix:</strong>{' '}
        {data.fully_covered_note}
      </div>

      <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 overflow-x-auto">
        <table className="w-full text-[11px] text-left">
          <thead>
            <tr className="border-b border-slate-300 dark:border-slate-700 text-slate-500">
              <th className="py-2 pr-3 sticky left-0 bg-white/95 dark:bg-[#0D253A]">District (26)</th>
              <th className="py-2 pr-2">Coverage</th>
              <th className="py-2 pr-2">Wells</th>
              {keys.map((k) => (
                <th key={k} className="py-2 px-1 text-center font-mono text-[10px]">
                  {LAYER_LABELS[k]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.districts.map((d: any) => (
              <tr key={d.district_name} className="border-b border-slate-200/50 dark:border-slate-800 last:border-0">
                <td className="py-1.5 pr-3 font-semibold sticky left-0 bg-white/95 dark:bg-[#0D253A] whitespace-nowrap">
                  {d.district_name}
                </td>
                <td className="py-1.5 pr-2 font-mono font-bold text-cyan-700 dark:text-[#00C8E8]">
                  {d.available_count}/{d.total_layers} ({d.coverage_pct}%)
                </td>
                <td className="py-1.5 pr-2 font-mono">{d.cgwb_well_count}</td>
                {keys.map((k) => (
                  <td key={k} className="py-1.5 px-1 text-center">
                    {d.checks[k] ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500 inline" />
                    ) : (
                      <Minus className="h-3.5 w-3.5 text-slate-400/70 inline" />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
