import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Printer, Sparkles, Wrench } from 'lucide-react';
import { useVillage } from '../../hooks/useVillageContext';
import { portalApi } from '../../services/portalApi';
import { PortalTabs, type PortalTabItem, usePortalTab } from '../../components/PortalTabs';
import { IntelligencePage } from '../IntelligencePage';
import { ActionsPage } from '../ActionsPage';

const REPORT_TABS: PortalTabItem[] = [
  { id: 'exports', label: 'Reports & CSV', icon: FileSpreadsheet },
  { id: 'explain', label: 'AquaExplain (Unified)', icon: Sparkles, badge: 'Unified' },
  { id: 'actions', label: 'AquaAction (Planner)', icon: Wrench, badge: 'ROI' },
];

const REPORTS = [
  { key: 'groundwater', title: 'Groundwater Report (CSV)', desc: 'Verified village groundwater observations (m bgl) with provenance labels.' },
  { key: 'rainfall', title: 'Water / Rainfall Report (CSV)', desc: 'Recorded rainfall time series with source tags.' },
  { key: 'complaints', title: 'Complaints Report (CSV)', desc: 'Submitted tickets, categories, priorities & statuses.' },
  { key: 'agri', title: 'Agricultural Crop Water Report (CSV)', desc: 'FAO-56 crop water requirement reference estimates.' },
];

export const OfficerReportsPage: React.FC = () => {
  const { activeTab, setActiveTab } = usePortalTab(REPORT_TABS, 'exports');
  const { selectedVillage, selectedVillageId } = useVillage();
  const [summary, setSummary] = useState<any>(null);

  useEffect(() => {
    if (activeTab !== 'exports' || !selectedVillageId) return;
    portalApi.getReportSummary(selectedVillageId).then(setSummary).catch(() => setSummary(null));
  }, [activeTab, selectedVillageId]);

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">Officer Portal · Reports & Intelligence</p>
            <h2 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
              <FileSpreadsheet className="h-6 w-6 text-teal-500" /> Reports, AquaExplain & AquaAction
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#A7BACB]">
              Export verified CSVs, inspect unified cross-stream explainability & optimize interventions for {selectedVillage?.name || 'selected village'}.
            </p>
          </div>
          {activeTab === 'exports' && (
            <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/85 dark:bg-[#102B40] border border-slate-300 dark:border-cyan-900/60 cursor-pointer print:hidden">
              <Printer className="h-4 w-4" /> Print Summary
            </button>
          )}
        </div>
        <PortalTabs tabs={REPORT_TABS} activeTab={activeTab} onChange={setActiveTab} ariaLabel="Reports and intelligence sections" />
      </div>

      {activeTab === 'explain' && <IntelligencePage />}
      {activeTab === 'actions' && <ActionsPage />}

      {activeTab === 'exports' && (
        <div className="space-y-6">
          {summary && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
                <span className="text-slate-500">Groundwater Observations</span>
                <p className="text-2xl font-extrabold mt-1">{summary.counts.groundwater_observations}</p>
              </div>
              <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
                <span className="text-slate-500">Rainfall Observations</span>
                <p className="text-2xl font-extrabold mt-1">{summary.counts.rainfall_observations}</p>
              </div>
              <div className="rounded-2xl p-4 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50">
                <span className="text-slate-500">Logged Complaints</span>
                <p className="text-2xl font-extrabold mt-1">{summary.counts.complaints}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {REPORTS.map((r) => (
              <div key={r.key} className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 flex flex-col justify-between gap-4">
                <div>
                  <h3 className="font-bold text-sm">{r.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-[#A7BACB] mt-1">{r.desc}</p>
                </div>
                {selectedVillageId && (
                  <a
                    href={portalApi.getReportExportUrl(r.key, selectedVillageId)}
                    download
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 text-xs font-extrabold"
                  >
                    <Download className="h-4 w-4" /> Download CSV
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
