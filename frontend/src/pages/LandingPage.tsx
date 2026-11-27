import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  CloudRain,
  Droplets,
  Play,
  ShieldCheck,
  Sparkles,
  Waves,
  Wrench,
} from 'lucide-react';
import { useVillage } from '../hooks/useVillageContext';
import { WATER_IMAGES } from '../constants/waterImages';
import { FloatingCard } from '../components/animations/FloatingCard';
import { FloatingText } from '../components/animations/FloatingText';
import { GlowButton } from '../components/animations/GlowButton';
import { EcosystemFlowVisual } from '../components/visuals/EcosystemFlowVisual';

export const LandingPage: React.FC = () => {
  const { loadScenario } = useVillage();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);

  const launchDemo = async (scenario: 'normal_sufficient' | 'reduced_rainfall_high_demand') => {
    setBusy(scenario);
    try {
      await loadScenario(scenario);
      navigate('/dashboard');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-10 pb-12">
      {/* Hero Section with Floating Water Imagery & Dark Translucent Glassmorphism */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-900/40 shadow-2xl transition-all duration-300 hover:border-cyan-400/50">
        {/* Background Image with Parallax Float */}
        <div className="absolute inset-0 z-0">
          <img
            src={WATER_IMAGES.heroStream}
            alt="Pristine flowing water"
            className="w-full h-full object-cover object-center filter saturate-125 animate-image-float"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#071827]/95 via-[#091F35]/90 to-[#0A2239]/80 backdrop-blur-[2px]" />
          <div className="absolute inset-0 bg-radial-at-t from-cyan-500/10 via-transparent to-transparent" />
        </div>

        {/* Hero Content with Floating Typography */}
        <div className="relative z-10 p-6 sm:p-10 lg:p-14 max-w-3xl space-y-5 text-white">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/20 text-[#00C8E8] text-xs font-extrabold border border-cyan-400/40 backdrop-blur-md animate-badge-bob">
            <ShieldCheck className="h-4 w-4" />
            <span>Pilot Region: Srikakulam District, Andhra Pradesh</span>
          </div>

          <FloatingText as="h1" gradient="cyan-teal" className="text-3xl sm:text-5xl font-extrabold leading-[1.15]">
            Observe. Predict. <br className="hidden sm:inline" />
            Explain. Prevent.
          </FloatingText>

          <p className="text-slate-200 dark:text-[#A7BACB] text-sm sm:text-base leading-relaxed font-normal">
            A next-generation rural water-intelligence platform that combines computer vision for tanks &amp; wells (
            <strong className="text-[#00C8E8]">AquaVision</strong>) with independent hydro-meteorological
            water-balance forecasting (<strong className="text-[#18D6C0]">AquaPredict</strong>). Built with strict
            scientific honesty for Gram Panchayats and rural engineers.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link to="/dashboard">
              <GlowButton variant="primary" size="lg" icon={<ArrowRight className="h-4 w-4" />}>
                Open Live Dashboard
              </GlowButton>
            </Link>

            <Link to="/vision">
              <GlowButton variant="secondary" size="lg" icon={<Camera className="h-4 w-4 text-[#00C8E8]" />}>
                Try AquaVision (Photo)
              </GlowButton>
            </Link>

            <Link to="/predict">
              <GlowButton variant="secondary" size="lg" icon={<CloudRain className="h-4 w-4 text-[#18D6C0]" />}>
                Try AquaPredict (Data)
              </GlowButton>
            </Link>
          </div>
        </div>
      </section>

      {/* The Four Core Pillars with Independent Floating Cards */}
      <section className="space-y-4">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-sky-600 dark:text-[#00C8E8]">
            Modular Architecture
          </span>
          <FloatingText as="h2" gradient="cyan-teal" className="text-xl sm:text-2xl font-bold">
            Four Pillars of Rural Water Intelligence
          </FloatingText>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: AquaVision (Float 1) */}
          <FloatingCard variant="float-1" tilt={true} className="p-6 space-y-3 relative overflow-hidden group">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-sky-500/20 to-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-[#00C8E8] transition-transform duration-300 group-hover:scale-110">
              <Camera className="h-6 w-6" />
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] group-hover:text-[#00C8E8] transition-colors">
              1. AquaVision
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">
              Accepts water tank and open-well photos. Analyzes visible water regions via transparent OpenCV HSV/texture
              without claiming underground aquifer depths.
            </p>
            <Link
              to="/vision"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 dark:text-[#00C8E8] pt-1 hover:underline"
            >
              Explore Vision <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </FloatingCard>

          {/* Card 2: AquaPredict (Float 2) */}
          <FloatingCard variant="float-2" tilt={true} className="p-6 space-y-3 relative overflow-hidden group">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-teal-500/20 border border-teal-500/30 flex items-center justify-center text-[#18D6C0] transition-transform duration-300 group-hover:scale-110">
              <CloudRain className="h-6 w-6" />
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] group-hover:text-[#18D6C0] transition-colors">
              2. AquaPredict
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">
              Calculates daily supply-demand deficits and storage depletion using live Open-Meteo weather and dated
              groundwater (m bgl) without requiring photos.
            </p>
            <Link
              to="/predict"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-600 dark:text-[#18D6C0] pt-1 hover:underline"
            >
              Run Prediction <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </FloatingCard>

          {/* Card 3: AquaExplain (Float 3) */}
          <FloatingCard variant="float-3" tilt={true} className="p-6 space-y-3 relative overflow-hidden group">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-cyan-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 transition-transform duration-300 group-hover:scale-110">
              <Sparkles className="h-6 w-6 text-[#00C8E8]" />
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] group-hover:text-indigo-400 transition-colors">
              3. AquaExplain
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">
              Corroborates image and predictive streams side-by-side without blending incompatible units into a
              meaningless single number.
            </p>
            <Link
              to="/intelligence"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 pt-1 hover:underline"
            >
              View Explainability <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </FloatingCard>

          {/* Card 4: AquaAction (Float 4) */}
          <FloatingCard variant="float-4" tilt={true} className="p-6 space-y-3 relative overflow-hidden group">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-teal-500/20 to-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 transition-transform duration-300 group-hover:scale-110">
              <Wrench className="h-6 w-6" />
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-[#F1F7FC] group-hover:text-emerald-400 transition-colors">
              4. AquaAction
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">
              Ranks leakage fixes, valve scheduling, check-dam desilting, and emergency supply by ROI within the
              village's available funding budget.
            </p>
            <Link
              to="/actions"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 pt-1 hover:underline"
            >
              Plan Actions <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </FloatingCard>
        </div>
      </section>

      {/* Living Rural Watershed Ecosystem Interactive Visual */}
      <section>
        <EcosystemFlowVisual />
      </section>

      {/* Demonstration Scenarios & Technical Guarantees */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Hackathon Scenarios (Float 1) */}
        <FloatingCard variant="float-1" tilt={true} className="p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5">
            <Droplets className="h-5 w-5 text-[#00C8E8] animate-pulse" />
            <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-[#F1F7FC]">
              Hackathon Demonstration Scenarios
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">
            Real Srikakulam villages start without invented measurements. You can load an explicitly labeled simulated
            dataset below to showcase all features under safe or stressed conditions:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              onClick={() => launchDemo('normal_sufficient')}
              disabled={busy !== null}
              className="p-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-left transition-all duration-300 cursor-pointer disabled:opacity-50 space-y-1.5 group hover:scale-[1.02] active:scale-95"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Scenario A (Simulated)
                </span>
                <Play className="h-3 w-3 text-emerald-500 group-hover:translate-x-0.5 transition-transform" />
              </div>
              <p className="text-xs font-bold text-slate-900 dark:text-[#F1F7FC]">
                Normal Rain &amp; Sufficient Supply
              </p>
              <p className="text-[11px] text-slate-500 dark:text-[#A7BACB]">
                {busy === 'normal_sufficient' ? 'Loading scenario...' : 'Healthy 80% storage & 3.85 m bgl table'}
              </p>
            </button>

            <button
              onClick={() => launchDemo('reduced_rainfall_high_demand')}
              disabled={busy !== null}
              className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-left transition-all duration-300 cursor-pointer disabled:opacity-50 space-y-1.5 group hover:scale-[1.02] active:scale-95"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Scenario B (Simulated)
                </span>
                <Play className="h-3 w-3 text-amber-500 group-hover:translate-x-0.5 transition-transform" />
              </div>
              <p className="text-xs font-bold text-slate-900 dark:text-[#F1F7FC]">
                Reduced Rain &amp; High Demand
              </p>
              <p className="text-[11px] text-slate-500 dark:text-[#A7BACB]">
                {busy === 'reduced_rainfall_high_demand'
                  ? 'Loading scenario...'
                  : '36k L/d deficit & 9.8 m bgl critical drop'}
              </p>
            </button>
          </div>
        </FloatingCard>

        {/* Scientific Honesty Guarantees (Float 2) */}
        <FloatingCard variant="float-2" tilt={true} className="p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5">
            <Waves className="h-5 w-5 text-[#18D6C0] animate-pulse" />
            <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-[#F1F7FC]">
              Scientific Honesty Guarantees
            </h3>
          </div>
          <ul className="space-y-2.5 text-xs text-slate-600 dark:text-[#A7BACB]">
            {[
              'Real Open-Meteo weather API with 16-day forecast horizon strictly respected.',
              'No fake groundwater data: missing official readings remain explicitly unobserved.',
              'Open-well photographs are never claimed to measure underground aquifers.',
              'Tank volume estimates require verified geometry, dimensions, and calibration.',
              'Heuristic 0–100 water-stress score is fully documented and never disguised as validated ML probability.',
            ].map((rule, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#00C8E8] shrink-0 mt-0.5" />
                <span className="leading-relaxed">{rule}</span>
              </li>
            ))}
          </ul>
        </FloatingCard>
      </section>
    </div>
  );
};
