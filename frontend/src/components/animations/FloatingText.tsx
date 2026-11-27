import React from 'react';

export interface FloatingTextProps {
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span';
  gradient?: 'cyan-teal' | 'ocean-blue' | 'aurora' | 'none';
  float?: boolean;
  glow?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const FloatingText: React.FC<FloatingTextProps> = ({
  as = 'h2',
  gradient = 'none',
  float = true,
  glow = false,
  className = '',
  children,
}) => {
  const Component = as;

  const gradientClass =
    gradient === 'cyan-teal'
      ? 'bg-gradient-to-r from-cyan-400 via-teal-300 to-[#00C8E8] bg-clip-text text-transparent animate-gradient-text'
      : gradient === 'ocean-blue'
      ? 'bg-gradient-to-r from-sky-400 via-blue-400 to-indigo-300 bg-clip-text text-transparent animate-gradient-text'
      : gradient === 'aurora'
      ? 'bg-gradient-to-r from-emerald-400 via-cyan-300 to-sky-400 bg-clip-text text-transparent animate-gradient-text'
      : '';

  const floatClass = float ? 'animate-float-text' : '';
  const glowClass = glow ? 'drop-shadow-[0_0_16px_rgba(0,200,232,0.4)]' : '';

  return (
    <Component className={`tracking-tight ${gradientClass} ${floatClass} ${glowClass} ${className}`}>
      {children}
    </Component>
  );
};
