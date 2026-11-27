import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Info,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';
import { useVillage } from '../hooks/useVillageContext';
import { useTheme } from '../hooks/useThemeContext';
import { RiskBadge } from '../components/RiskBadge';
import { WATER_IMAGES } from '../constants/waterImages';
import { FloatingCard } from '../components/animations/FloatingCard';
import { FloatingText } from '../components/animations/FloatingText';
import { GlowButton } from '../components/animations/GlowButton';
import { DroughtRiskVisual } from '../components/visuals/DroughtRiskVisual';

export const RiskPage: React.FC = () => {
  const { selectedVillageId } = useVillage();
  const { isDark } = useTheme();
  const [risk, setRisk] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedVillageId) return;
    setLoading(true);
    api
      .getRisk(selectedVillageId)
      .then(setRisk)
      .finally(() => setLoading(false));
  }, [selectedVillageId]);

  if (loading && !risk) {
    return (
      <FloatingCard variant="float-1" className="p-10 text-center text-slate-500 dark:text-[#A7BACB]">
        Calculating Explainable Risk Assessment...
      </FloatingCard>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 text-[#00C8E8] text-xs font-bold border border-cyan-400/30 mb-2 animate-badge-bob">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>TRANSPARENT SCIENTIFIC SCORING</span>
        </div>
        <FloatingText as="h2" gradient="cyan-teal" className="text-2xl sm:text-3xl font-extrabold">
          Explainable Risk Analysis
        </FloatingText>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-[#A7BACB] mt-1 leading-relaxed max-w-3xl">
          Detailed mathematical breakdown of the documented heuristic water-stress score (0–100) across four
          categories: Low, Moderate, High, and Critical. Never disguised as a validated machine-learning probability.
        </p>
      </div>

      {/* Four Category Reference Legend (Independent Floats) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { cat: 'Low', range: '0 – 24 pts', desc: 'Storage buffer >10 days, favorable supply-demand, stable aquifer', variant: 'float-1' as const },
          { cat: 'Moderate', range: '25 – 49 pts', desc: 'Slight deficit or below-normal monsoon; plan conservation', variant: 'float-2' as const },
          { cat: 'High', range: '50 – 74 pts', desc: 'Depleted storage <5 days or declining groundwater trend; act', variant: 'float-3' as const },
          { cat: 'Critical', range: '75 – 100 pts', desc: 'Severe water deficit & dry weather; emergency relief needed', variant: 'float-4' as const },
        ].map((item) => (
          <FloatingCard key={item.cat} variant={item.variant} tilt={true} className="p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <RiskBadge category={item.cat} size="sm" />
              <span className="text-xs font-bold text-slate-700 dark:text-[#F1F7FC]">{item.range}</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-[#A7BACB] leading-relaxed">{item.desc}</p>
          </FloatingCard>
        ))}
      </div>

      {/* Dynamic Animated Drought & Watershed Stress Visual */}
      <DroughtRiskVisual
        score={risk?.heuristic_risk_score ?? 35}
        category={risk?.risk_category ?? 'Moderate'}
        bufferDays={risk?.buffer_days ?? 9}
        rainfallStatus={risk?.rainfall_status ?? 'Monsoon Watch Normal'}
        aquiferTrend={risk?.aquifer_trend ?? 'Stable (CGWB Srikakulam)'}
      />

      {risk?.status === 'AVAILABLE' ? (
        <div className="space-y-6">
          <FloatingCard variant="float-1" tilt={false} className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-2xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-[#00C8E8] animate-float-text">
                  <Activity className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-lg sm:text-xl text-slate-900 dark:text-[#F1F7FC]">
                    {risk.village_name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#A7BACB]">{risk.forecast_period_label}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <RiskBadge category={risk.risk_category} size="lg" />
                <div className="text-right">
                  <span className="text-3xl font-extrabold text-slate-900 dark:text-[#F1F7FC] animate-float-text">
                    {risk.heuristic_risk_score}
                  </span>
                  <span className="text-xs text-slate-400 block font-semibold">Heuristic Score (0-100)</span>
                </div>
              </div>
            </div>

            {/* Factor Bar Chart */}
            <div className="h-64 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={risk.contributing_factors}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 40, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e3a5f' : '#e2e8f0'} />
                  <XAxis type="number" domain={[0, 40]} tick={{ fontSize: 11, fill: isDark ? '#A7BACB' : '#64748b' }} />
                  <YAxis
                    dataKey="factor"
                    type="category"
                    tick={{ fontSize: 11, fill: isDark ? '#A7BACB' : '#64748b' }}
                    width={120}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#102B40' : '#ffffff',
                      borderColor: isDark ? '#1e3a5f' : '#e2e8f0',
                      borderRadius: '16px',
                      color: isDark ? '#F1F7FC' : '#0f172a',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="points" name="Assigned Points" fill={isDark ? '#00C8E8' : '#0284c7'} radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Contributing Factor Cards */}
            <div className="space-y-3">
              <h4 className="font-bold text-sm text-slate-900 dark:text-[#F1F7FC]">Factor Breakdown &amp; Rationale:</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {risk.contributing_factors.map((f: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl border border-slate-200/80 dark:border-cyan-900/40 bg-white/60 dark:bg-[#102B40]/70 space-y-1.5 transition-all duration-300 hover:border-cyan-400/50 hover:translate-x-1"
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-900 dark:text-[#F1F7FC]">{f.factor}</span>
                      <span className="text-[#00C8E8] animate-float-text">
                        {f.points} / {f.max_points} pts ({f.impact})
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">{f.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200/80 dark:border-cyan-900/40 flex justify-between items-center text-xs">
              <span className="text-slate-500 dark:text-[#A7BACB]">Confidence: {risk.data_confidence}</span>
              <Link to="/actions">
                <GlowButton variant="primary" size="sm" icon={<ArrowRight className="h-3.5 w-3.5" />}>
                  Formulate Prevention Actions
                </GlowButton>
              </Link>
            </div>
          </FloatingCard>
        </div>
      ) : (
        <FloatingCard variant="float-2" tilt={false} className="p-10 text-center space-y-3">
          <Activity className="h-10 w-10 text-[#00C8E8] mx-auto animate-float-text" />
          <h3 className="font-bold text-base text-slate-800 dark:text-[#F1F7FC]">No Risk Assessment Available</h3>
          <p className="text-xs text-slate-500 dark:text-[#A7BACB] max-w-md mx-auto">
            Please run an AquaPredict analysis for this village first to calculate the multi-factor risk score.
          </p>
          <Link to="/predict">
            <GlowButton variant="primary" size="md">
              Go to AquaPredict
            </GlowButton>
          </Link>
        </FloatingCard>
      )}
    </div>
  );
};
