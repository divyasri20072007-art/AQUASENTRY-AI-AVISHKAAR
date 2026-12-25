import React from 'react';

interface ModuleHeroBannerProps {
  image: 'river' | 'groundwater' | 'agri';
  eyebrow: string;
  title: string;
  subtitle: string;
  rightSlot?: React.ReactNode;
}

const IMAGE_MAP = {
  river: '/images/welcome-hero.jpg',
  groundwater: '/images/aquaground-banner.jpg',
  agri: '/images/aquaagri-banner.jpg',
};

/**
 * Reusable high-contrast water-themed banner strip with local optimized imagery.
 */
export const ModuleHeroBanner: React.FC<ModuleHeroBannerProps> = ({
  image,
  eyebrow,
  title,
  subtitle,
  rightSlot,
}) => {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-cyan-500/25 shadow-xl min-h-[132px] flex items-center">
      <img
        src={IMAGE_MAP[image]}
        alt=""
        loading="lazy"
        className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01] pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#041424]/92 via-[#072642]/82 to-[#063244]/55 pointer-events-none" />
      <div className="relative z-10 w-full p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 text-white">
        <div className="space-y-1 max-w-2xl">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-300">
            {eyebrow}
          </p>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight drop-shadow-sm">
            {title}
          </h2>
          <p className="text-xs sm:text-[13px] text-slate-200/95 leading-relaxed">
            {subtitle}
          </p>
        </div>
        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    </div>
  );
};
