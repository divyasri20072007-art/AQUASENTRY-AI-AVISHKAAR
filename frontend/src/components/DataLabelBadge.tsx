import React from 'react';
import { usePortal } from '../hooks/usePortalContext';
import { DATA_LABEL_TE } from '../i18n/translations';

export type DataProvenanceLabel =
  | 'Measured'
  | 'Official estimate'
  | 'Model estimate'
  | 'Unavailable';

const STYLES: Record<DataProvenanceLabel, string> = {
  Measured: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
  'Official estimate': 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40',
  'Model estimate': 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40',
  Unavailable: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/40',
};

export const DataLabelBadge: React.FC<{
  label: DataProvenanceLabel | string;
  className?: string;
}> = ({ label, className = '' }) => {
  const { language } = usePortal();
  const safe: DataProvenanceLabel =
    label === 'Measured' || label === 'Official estimate' || label === 'Model estimate' || label === 'Unavailable'
      ? label
      : 'Unavailable';
  const text = language === 'te' ? DATA_LABEL_TE[safe] || safe : safe;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-bold border whitespace-nowrap ${STYLES[safe]} ${className}`}>
      {text}
    </span>
  );
};
