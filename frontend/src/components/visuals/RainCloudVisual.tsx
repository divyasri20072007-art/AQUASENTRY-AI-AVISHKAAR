import React from 'react';
import { Cloud, Droplet, Sparkles } from 'lucide-react';

export interface RainCloudVisualProps {
  rainfallMm?: number;
  className?: string;
  showDrops?: boolean;
}

export const RainCloudVisual: React.FC<RainCloudVisualProps> = ({
  rainfallMm,
  className = '',
  showDrops = true,
}) => {
  return (
    <div className={`relative flex flex-col items-center justify-center p-4 ${className}`}>
      {/* Drifting Cloud Group */}
      <div className="relative animate-cloud-drift flex items-center justify-center">
        {/* Soft cyan aura behind cloud */}
        <div className="absolute w-24 h-14 bg-cyan-400/20 dark:bg-cyan-500/20 rounded-full blur-xl" />

        <svg className="w-24 h-16 text-sky-400 dark:text-[#00C8E8] drop-shadow-[0_4px_12px_rgba(0,200,232,0.35)]" viewBox="0 0 64 40" fill="currentColor">
          <path d="M46 16c-.3-5.5-4.8-10-10.3-10-4.1 0-7.8 2.5-9.3 6.3C25 11.5 23.5 11 22 11c-5 0-9 4-9 9 0 .5.1 1 .2 1.5C9.4 22.4 6 26.3 6 31c0 5 4 9 9 9h31c5 0 9-4 9-9 0-4.6-3.4-8.5-7.9-8.9.6-1.9.9-4 .9-6.1z" opacity="0.9" />
          <path d="M42 18c-.2-4.5-3.9-8-8.4-8-3.4 0-6.4 2-7.6 5.1C24.8 14.4 23.6 14 22.3 14c-4.1 0-7.4 3.3-7.4 7.4 0 .4.1.8.2 1.2-3.1.7-5.1 3.5-5.1 6.8 0 4.1 3.3 7.4 7.4 7.4h25.4c4.1 0 7.4-3.3 7.4-7.4 0-3.8-2.8-7-6.5-7.3.5-1.6.7-3.3.7-5.1z" fill="#ffffff" fillOpacity="0.3" />
        </svg>

        {rainfallMm !== undefined && (
          <span className="absolute -top-1 -right-2 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold bg-cyan-500 text-[#071827] shadow-xs">
            {rainfallMm}mm
          </span>
        )}
      </div>

      {/* Animated Staggered Rain Droplets Falling */}
      {showDrops && (
        <div className="relative w-20 h-10 flex justify-around mt-1">
          <div className="w-1 h-3 rounded-full bg-gradient-to-b from-[#00C8E8] to-transparent animate-raindrop-1" />
          <div className="w-1.5 h-4 rounded-full bg-gradient-to-b from-sky-400 to-transparent animate-raindrop-2" />
          <div className="w-1 h-3.5 rounded-full bg-gradient-to-b from-teal-400 to-transparent animate-raindrop-3" />
          <div className="w-1 h-2.5 rounded-full bg-gradient-to-b from-cyan-300 to-transparent animate-raindrop-1" style={{ animationDelay: '0.5s' }} />
        </div>
      )}
    </div>
  );
};
