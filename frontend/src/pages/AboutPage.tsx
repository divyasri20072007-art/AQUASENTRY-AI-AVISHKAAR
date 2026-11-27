import React from 'react';
import { CheckCircle2, Droplets, Info, ShieldCheck, Waves } from 'lucide-react';
import { WATER_IMAGES } from '../constants/waterImages';
import { FloatingCard } from '../components/animations/FloatingCard';
import { FloatingText } from '../components/animations/FloatingText';
import { GlowButton } from '../components/animations/GlowButton';
import { EcosystemFlowVisual } from '../components/visuals/EcosystemFlowVisual';
import { Link } from 'react-router-dom';

export const AboutPage: React.FC = () => {
  return (
    <div className="space-y-8 pb-12 max-w-5xl">
      {/* Floating Header Banner with Real Ripple Water Imagery */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-cyan-900/40 p-6 sm:p-10 shadow-2xl transition-all duration-300 hover:border-cyan-400/50">
        <div className="absolute inset-0 z-0">
          <img
            src={WATER_IMAGES.ripplesDroplet}
            alt="Concentric water ripples"
            className="w-full h-full object-cover object-center filter saturate-110 animate-image-float"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900/95 via-slate-900/85 to-[#071827]/80 dark:from-[#071827]/98 dark:via-[#091F35]/92 dark:to-[#071827]/85 backdrop-blur-[2px]" />
        </div>

        <div className="relative z-10 max-w-3xl space-y-3 text-white">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00C8E8]/20 text-[#00C8E8] text-xs font-bold border border-cyan-400/30 animate-badge-bob">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>ETHICAL AI &amp; HYDRO-INTELLIGENCE ARCHITECTURE</span>
          </div>
          <FloatingText as="h2" gradient="cyan-teal" className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            About AquaSentry AI
          </FloatingText>
          <p className="text-xs sm:text-base text-slate-300 dark:text-[#A7BACB] leading-relaxed">
            <strong className="text-[#00C8E8]">Observe. Predict. Explain. Prevent.</strong> Designed to protect rural
            village communities from acute water shortages through actionable, explainable intelligence.
          </p>
        </div>
      </div>

      {/* Srikakulam Hydrological Watershed Ecosystem Animation */}
      <EcosystemFlowVisual />

      {/* Mission & Principles (Float 1) */}
      <FloatingCard variant="float-1" tilt={false} className="p-6 sm:p-10 space-y-6">
        <div className="flex items-center gap-2.5 text-sky-700 dark:text-[#00C8E8]">
          <Waves className="h-6 w-6 animate-pulse" />
          <FloatingText as="h3" gradient="cyan-teal" className="text-lg sm:text-xl font-extrabold">
            Platform Architecture &amp; Scientific Integrity
          </FloatingText>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-[#A7BACB] leading-relaxed">
          Rural water platforms frequently fail when they either force dependency on fragile IoT sensors or fabricate
          AI predictions from unvalidated synthetic data. <strong>AquaSentry AI</strong> takes an honest, dual-stream
          approach specifically adapted for rural regions like Srikakulam district, Andhra Pradesh:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-5 rounded-2xl bg-slate-50/80 dark:bg-[#071827]/70 border border-slate-200/80 dark:border-cyan-900/40 space-y-2 transition-all duration-300 hover:border-cyan-400/50 hover:translate-x-1">
            <h4 className="font-bold text-sm text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#00C8E8] shadow-xs" />
              AquaVision (Independent CV Mode)
            </h4>
            <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">
              Provides color, texture, and Hough-contour segmentation on open wells, tanks, and village ponds.
              Transparently states physical limitations: an image of an open well reflects visible surface water and
              cannot measure total aquifer reserves or predict future weather.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50/80 dark:bg-[#071827]/70 border border-slate-200/80 dark:border-cyan-900/40 space-y-2 transition-all duration-300 hover:border-teal-400/50 hover:translate-x-1">
            <h4 className="font-bold text-sm text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#18D6C0] shadow-xs" />
              AquaPredict (Independent Data Mode)
            </h4>
            <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">
              Runs without requiring photos. Combines live Open-Meteo precipitation/ET0 (capped at its 16-day forecast
              limit), verified CGWB/India-WRIS groundwater observations in m bgl, and village daily water demand vs
              supply balances.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50/80 dark:bg-[#071827]/70 border border-slate-200/80 dark:border-cyan-900/40 space-y-2 transition-all duration-300 hover:border-indigo-400/50 hover:translate-x-1">
            <h4 className="font-bold text-sm text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-400 shadow-xs" />
              AquaExplain (Unified Intelligence)
            </h4>
            <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">
              Cross-validates visual state against data predictions when both exist. Identifies corroboration (e.g., low
              tank + declining groundwater) or divergence (full tank + high village-wide deficit) without forcing
              unrelated metrics into an artificial score.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50/80 dark:bg-[#071827]/70 border border-slate-200/80 dark:border-cyan-900/40 space-y-2 transition-all duration-300 hover:border-teal-400/50 hover:translate-x-1">
            <h4 className="font-bold text-sm text-slate-900 dark:text-[#F1F7FC] flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-teal-400 shadow-xs" />
              AquaAction (Budget Optimization)
            </h4>
            <p className="text-xs text-slate-600 dark:text-[#A7BACB] leading-relaxed">
              Knapsack-style prioritization of leak repairs, valve balancing, rainwater harvesting, and tanker
              contingencies matching the Gram Panchayat&apos;s available funding ceiling. All default parameters are
              explicitly labeled as user estimates.
            </p>
          </div>
        </div>

        {/* Scientific Honesty Commitments */}
        <div className="p-5 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-xs sm:text-sm text-slate-800 dark:text-cyan-200 space-y-2">
          <p className="font-bold text-sky-950 dark:text-[#00C8E8] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#00C8E8]" /> Core Scientific Honesty Commitments
          </p>
          <ul className="space-y-1 text-xs text-slate-700 dark:text-[#A7BACB]">
            <li>• Never calculate underground aquifer depth from an ordinary photograph of an open well.</li>
            <li>• Never claim that a single dry well proves a whole village is facing a drought.</li>
            <li>• Never substitute simulated numbers when an external weather or groundwater API fails.</li>
            <li>• Always label demonstration scenarios with explicit warnings for hackathon judges.</li>
          </ul>
        </div>

        <div className="pt-2 flex justify-end">
          <Link to="/dashboard">
            <GlowButton variant="primary" size="md">
              Launch Main Dashboard
            </GlowButton>
          </Link>
        </div>
      </FloatingCard>
    </div>
  );
};
