import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Droplets,
  Info,
  Plus,
  Sliders,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { api } from '../services/api';
import { useVillage } from '../hooks/useVillageContext';
import { WATER_IMAGES } from '../constants/waterImages';
import { FloatingCard } from '../components/animations/FloatingCard';
import { FloatingText } from '../components/animations/FloatingText';
import { GlowButton } from '../components/animations/GlowButton';
import { ConservationVisual } from '../components/visuals/ConservationVisual';

interface CustomAction {
  action_name: string;
  category: string;
  estimated_cost_inr: number;
  expected_water_savings_liters_per_day: number;
  implementation_days: number;
  feasibility: 'High' | 'Medium' | 'Low';
  is_user_estimate: boolean;
}

export const ActionsPage: React.FC = () => {
  const { selectedVillageId, selectedVillage } = useVillage();
  const [budget, setBudget] = useState('40000');
  const [deficit, setDeficit] = useState('25000');
  const [includeStandard, setIncludeStandard] = useState(true);
  const [customActions, setCustomActions] = useState<CustomAction[]>([]);

  // Custom action builder fields
  const [cName, setCName] = useState('');
  const [cCat, setCCat] = useState('Rainwater Harvesting');
  const [cCost, setCCost] = useState('15000');
  const [cSavings, setCSavings] = useState('5000');
  const [cDays, setCDays] = useState('7');
  const [cFeas, setCFeas] = useState<'High' | 'Medium' | 'Low'>('High');

  const [result, setResult] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedVillageId) return;
    api
      .getLatestPrediction(selectedVillageId)
      .then((res) => {
        if (res.status === 'AVAILABLE' && res.supply_demand_gap_liters_per_day < 0) {
          setDeficit(String(Math.abs(res.supply_demand_gap_liters_per_day)));
        }
      })
      .catch(() => {});
  }, [selectedVillageId]);

  const addCustomAction = () => {
    if (!cName.trim()) return;
    setCustomActions((prev) => [
      ...prev,
      {
        action_name: cName.trim(),
        category: cCat,
        estimated_cost_inr: Number(cCost),
        expected_water_savings_liters_per_day: Number(cSavings),
        implementation_days: Number(cDays),
        feasibility: cFeas,
        is_user_estimate: true,
      },
    ]);
    setCName('');
  };

  const handleOptimize = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.optimizeInterventions({
        village_id: selectedVillageId,
        available_budget_inr: Number(budget),
        daily_deficit_liters: deficit ? Number(deficit) : null,
        custom_actions: customActions,
        include_standard_catalog: includeStandard,
      });
      setResult(res);
    } catch (err: any) {
      setError(err.message || 'Optimization failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Floating Header Banner with Clean Water Action Imagery */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-cyan-900/40 p-6 sm:p-8 shadow-2xl transition-all duration-300 hover:border-cyan-400/50">
        <div className="absolute inset-0 z-0">
          <img
            src={WATER_IMAGES.cleanWaterPour}
            alt="Drinking water conservation"
            className="w-full h-full object-cover object-center filter saturate-110 animate-image-float"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900/95 via-slate-900/85 to-[#071827]/80 dark:from-[#071827]/98 dark:via-[#091F35]/92 dark:to-[#071827]/85 backdrop-blur-[2px]" />
        </div>

        <div className="relative z-10 max-w-3xl space-y-2 text-white">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#18D6C0]/20 text-[#18D6C0] text-xs font-bold border border-teal-400/30 animate-badge-bob">
            <Wrench className="h-3.5 w-3.5" />
            <span>AQUAACTION · PREVENTIVE PLANNER &amp; ROI OPTIMIZER</span>
          </div>
          <FloatingText as="h2" gradient="cyan-teal" className="text-2xl sm:text-3xl font-extrabold">
            Budget-Constrained Intervention Optimizer
          </FloatingText>
          <p className="text-xs sm:text-sm text-slate-300 dark:text-[#A7BACB] leading-relaxed">
            Recommends the highest-impact water conservation and supply measures that fit inside your Gram Panchayat
            budget constraint using algorithmic 0/1 knapsack optimization.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Budget & Target Form (Float 1) */}
        <FloatingCard variant="float-1" tilt={true} className="lg:col-span-4 p-6 space-y-4">
          <form onSubmit={handleOptimize} className="space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <Coins className="h-4 w-4 text-[#00C8E8]" /> Optimization Parameters
            </h3>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                Available Budget (INR ₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="e.g., 40000"
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
              />
              <p className="text-[11px] text-slate-500 dark:text-[#A7BACB] mt-1">
                Gram Panchayat or Disaster Relief allocation
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-[#A7BACB] mb-1">
                Target Daily Deficit to Eliminate (L/day)
              </label>
              <input
                type="number"
                min={0}
                value={deficit}
                onChange={(e) => setDeficit(e.target.value)}
                placeholder="e.g., 25000"
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-[#00C8E8]"
              />
            </div>

            <div className="pt-1">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-[#A7BACB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeStandard}
                  onChange={(e) => setIncludeStandard(e.target.checked)}
                  className="rounded accent-[#00C8E8]"
                />
                <span>Include Standard Catalog (Repairs, Rationing, Recharge)</span>
              </label>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 p-3 text-xs text-rose-800 dark:text-rose-200 animate-bounce">
                {error}
              </div>
            )}

            <GlowButton
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              icon={<Sparkles className="h-4 w-4" />}
              className="w-full"
            >
              Optimize Intervention Portfolio
            </GlowButton>
          </form>
        </FloatingCard>

        {/* Custom Action Builder (Float 2) */}
        <FloatingCard variant="float-2" tilt={true} className="lg:col-span-8 p-6 space-y-4">
          <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#18D6C0]" /> Propose Custom Local Intervention
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">
            Add village-specific projects proposed by engineers (e.g. check-dam desiltation or farm-pond revival) to
            compete in the optimization knapsack.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <input
                type="text"
                placeholder="Action Name (e.g., Desilt South Tank Spillway)"
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <select
                value={cCat}
                onChange={(e) => setCCat(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-3 py-2 text-xs font-semibold"
              >
                <option value="Leak Repair">Leak Repair</option>
                <option value="Distribution Scheduling">Distribution Scheduling</option>
                <option value="Demand Management">Demand Management</option>
                <option value="Rainwater Harvesting">Rainwater Harvesting</option>
                <option value="Storage Expansion">Storage Expansion</option>
                <option value="Emergency Supply">Emergency Supply</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input
              type="number"
              placeholder="Cost (₹)"
              value={cCost}
              onChange={(e) => setCCost(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-2.5 py-2 text-xs font-semibold"
            />
            <input
              type="number"
              placeholder="Savings (L/day)"
              value={cSavings}
              onChange={(e) => setCSavings(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-2.5 py-2 text-xs font-semibold"
            />
            <input
              type="number"
              placeholder="Days"
              value={cDays}
              onChange={(e) => setCDays(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-2.5 py-2 text-xs font-semibold"
            />
            <select
              value={cFeas}
              onChange={(e) => setCFeas(e.target.value as any)}
              className="rounded-xl border border-slate-300 dark:border-cyan-900/50 bg-white/90 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC] px-2.5 py-2 text-xs font-semibold"
            >
              <option value="High">High Feasibility</option>
              <option value="Medium">Medium Feasibility</option>
              <option value="Low">Low Feasibility</option>
            </select>
          </div>

          <GlowButton variant="secondary" size="sm" onClick={addCustomAction} icon={<Plus className="h-3.5 w-3.5" />}>
            Add Custom Proposal to Portfolio
          </GlowButton>

          {customActions.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-[#A7BACB]">Custom Proposals Pending:</span>
              <div className="flex flex-wrap gap-2">
                {customActions.map((ca, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 text-slate-800 dark:text-[#00C8E8] text-xs font-semibold border border-cyan-500/30 animate-badge-bob"
                  >
                    <span>{ca.action_name}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      (₹{ca.estimated_cost_inr.toLocaleString()})
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </FloatingCard>
      </div>

      {/* Interactive Conservation and Engineering Structure Visuals */}
      <ConservationVisual category="Standard Interventions: Ground Recharge Pits & Distribution Pipeline Fixes" />

      {/* Recommended Portfolio Results (Float 3) */}
      {result && (
        <FloatingCard variant="float-3" tilt={false} className="p-6 sm:p-8 space-y-6 animate-entrance">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 dark:border-cyan-900/40 pb-4">
            <div>
              <FloatingText as="h3" gradient="cyan-teal" className="text-lg sm:text-xl font-bold">
                Recommended Action Portfolio
              </FloatingText>
              <p className="text-xs text-slate-500 dark:text-[#A7BACB]">
                Selected {result.selected_actions_count} measures to maximize water security within budget
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-bold">
              <div>
                <span className="text-slate-400 block text-[10px]">Total Cost:</span>
                <span className="text-slate-900 dark:text-[#F1F7FC] text-sm font-extrabold animate-float-text">
                  ₹{result.total_selected_cost_inr.toLocaleString()} / ₹{result.budget_limit_inr.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Water Saved:</span>
                <span className="text-emerald-500 text-sm font-extrabold animate-float-text">
                  +{result.total_expected_savings_liters_per_day.toLocaleString()} L/d
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Deficit Covered:</span>
                <span className="text-[#00C8E8] text-sm font-extrabold animate-float-text">
                  {result.deficit_coverage_pct}%
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {result.recommended_actions.map((act: any, idx: number) => (
              <div
                key={idx}
                className="p-4 rounded-2xl border border-slate-200/80 dark:border-cyan-900/40 bg-white/70 dark:bg-[#102B40]/80 space-y-2.5 flex flex-col justify-between transition-all duration-300 hover:border-cyan-400/60 hover:-translate-y-1 hover:shadow-lg"
              >
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="px-2 py-0.5 rounded-lg bg-cyan-500/10 text-[#00C8E8] font-bold text-[10px] border border-cyan-400/20">
                      {act.category}
                    </span>
                    <span className="text-emerald-500 font-bold text-[11px] animate-float-text">
                      ROI: {act.roi_liters_per_rupee} L/₹
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-[#F1F7FC]">{act.action_name}</h4>
                  <p className="text-xs text-slate-500 dark:text-[#A7BACB] mt-1 leading-relaxed">{act.description}</p>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-cyan-900/30 flex items-center justify-between text-xs font-semibold">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Cost:</span>
                    <span className="text-slate-900 dark:text-[#F1F7FC]">₹{act.estimated_cost_inr.toLocaleString()}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 block text-[10px]">Savings:</span>
                    <span className="text-emerald-500">+{act.expected_water_savings_liters_per_day.toLocaleString()} L/d</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {result.actions_not_selected?.length > 0 && (
            <div className="pt-4 border-t border-slate-200/80 dark:border-cyan-900/40 space-y-2 text-xs">
              <span className="font-bold text-slate-500 dark:text-[#A7BACB]">
                Secondary Measures (Exceeded Current Budget):
              </span>
              <div className="flex flex-wrap gap-2">
                {result.actions_not_selected.map((a: any, i: number) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[11px]"
                  >
                    {a.action_name} (₹{a.estimated_cost_inr.toLocaleString()})
                  </span>
                ))}
              </div>
            </div>
          )}
        </FloatingCard>
      )}
    </div>
  );
};
