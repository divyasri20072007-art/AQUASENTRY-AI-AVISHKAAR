import React from 'react';
import { WaterDropLogo } from './WaterDropLogo';

interface WaterLoaderProps {
  label?: string;
  fullScreen?: boolean;
}

/**
 * Lightweight animated water-ripple & droplet loading indicator.
 */
export const WaterLoader: React.FC<WaterLoaderProps> = ({
  label = 'Loading AquaSentry AI...',
  fullScreen = false,
}) => {
  const inner = (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-4 py-10 text-center"
    >
      <div className="relative flex items-center justify-center h-24 w-24">
        <span className="absolute inset-0 rounded-full border-2 border-cyan-400/50 animate-well-ripple-1" />
        <span className="absolute inset-0 rounded-full border-2 border-teal-400/40 animate-well-ripple-2" />
        <WaterDropLogo size="lg" animated />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-bold tracking-wide text-sky-800 dark:text-cyan-200">{label}</p>
        <div className="flex items-center justify-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="h-1.5 w-1.5 rounded-full bg-teal-400 animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#071827] text-white">
        {inner}
      </div>
    );
  }
  return inner;
};
