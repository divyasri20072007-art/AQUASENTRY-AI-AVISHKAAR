import React from 'react';

interface WaterDropLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  animated?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: 'h-9 w-9',
  md: 'h-11 w-11',
  lg: 'h-16 w-16',
  xl: 'h-20 w-20',
};

/**
 * Animated 3D-shaded SVG water-drop logo with internal liquid wave & specular highlight.
 * Respects prefers-reduced-motion via CSS animation classes.
 */
export const WaterDropLogo: React.FC<WaterDropLogoProps> = ({
  size = 'md',
  animated = true,
  className = '',
}) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <div
      className={`relative shrink-0 inline-flex items-center justify-center ${SIZE_MAP[size]} ${className}`}
      aria-hidden="true"
    >
      {animated && (
        <span className="absolute inset-0 rounded-full bg-cyan-400/20 blur-md animate-pulse-ring pointer-events-none" />
      )}
      <svg
        viewBox="0 0 80 80"
        className={`w-full h-full drop-shadow-[0_6px_18px_rgba(0,200,232,0.45)] ${
          animated ? 'animate-logo-float' : ''
        }`}
        fill="none"
      >
        <defs>
          <radialGradient id={`dropBody-${uid}`} cx="36%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#7DF9FF" />
            <stop offset="32%" stopColor="#00C8E8" />
            <stop offset="72%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#062B4D" />
          </radialGradient>
          <linearGradient id={`dropWave-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#18D6C0" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#7DF9FF" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.85" />
          </linearGradient>
          <clipPath id={`dropClip-${uid}`}>
            <path d="M40 8C40 8 15 34.5 15 51C15 64.8 26.2 74 40 74C53.8 74 65 64.8 65 51C65 34.5 40 8 40 8Z" />
          </clipPath>
        </defs>

        {/* Outer soft 3D glass ring */}
        <circle
          cx="40"
          cy="42"
          r="35"
          stroke="rgba(0,200,232,0.28)"
          strokeWidth="1.2"
          fill="rgba(7,24,39,0.55)"
        />

        {/* Core 3D water drop */}
        <path
          d="M40 8C40 8 15 34.5 15 51C15 64.8 26.2 74 40 74C53.8 74 65 64.8 65 51C65 34.5 40 8 40 8Z"
          fill={`url(#dropBody-${uid})`}
          stroke="rgba(165,243,252,0.55)"
          strokeWidth="1.2"
        />

        {/* Internal animated liquid crest */}
        <g clipPath={`url(#dropClip-${uid})`}>
          <path
            className={animated ? 'animate-wave-scroll' : ''}
            d="M-20 50 Q-5 44 10 50 T40 50 T70 50 T100 50 T130 50 L130 80 L-20 80 Z"
            fill={`url(#dropWave-${uid})`}
          />
          {/* Subtle inner rim glow */}
          <ellipse cx="40" cy="68" rx="18" ry="6" fill="rgba(125,249,255,0.28)" />
        </g>

        {/* 3D specular glass highlight */}
        <path
          d="M31 28C27 35 23 42 23 49"
          stroke="rgba(255,255,255,0.75)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle cx="34" cy="21" r="2.2" fill="rgba(255,255,255,0.85)" />
      </svg>
    </div>
  );
};
