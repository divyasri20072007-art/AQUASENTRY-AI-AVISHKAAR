import React, { useRef, useState } from 'react';

export interface FloatingCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'float-1' | 'float-2' | 'float-3' | 'float-4' | 'pulse' | 'none';
  tilt?: boolean;
  glowBorder?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const FloatingCard: React.FC<FloatingCardProps> = ({
  variant = 'float-1',
  tilt = true,
  glowBorder = false,
  className = '',
  children,
  style,
  ...props
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [tiltStyle, setTiltStyle] = useState<React.CSSProperties>({});
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!tilt || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    // Subtle 3D tilt calculation (-4 to +4 degrees)
    const rotateX = ((y - centerY) / centerY) * -4.5;
    const rotateY = ((x - centerX) / centerX) * 4.5;

    setTiltStyle({
      transform: `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(6px)`,
      transition: 'transform 0.1s ease-out',
    });
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setTiltStyle({
      transform: 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0px)',
      transition: 'transform 0.5s cubic-bezier(0.16, 1, 0.3, 1)',
    });
  };

  // Determine floating animation class when not hovering (hover pauses float to allow precise tilt)
  const floatClass = isHovered
    ? ''
    : variant === 'float-1'
    ? 'animate-float-1'
    : variant === 'float-2'
    ? 'animate-float-2'
    : variant === 'float-3'
    ? 'animate-float-3'
    : variant === 'float-4'
    ? 'animate-float-4'
    : variant === 'pulse'
    ? 'animate-glow-pulse'
    : '';

  const borderClass = glowBorder
    ? 'border-cyan-400/60 dark:border-[#00C8E8]/70 shadow-[0_0_24px_rgba(0,200,232,0.22)]'
    : 'border-slate-200/80 dark:border-cyan-900/40';

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{ ...tiltStyle, ...style }}
      className={`glass-panel rounded-3xl p-6 transition-all duration-300 relative ${borderClass} ${floatClass} ${className}`}
      {...props}
    >
      {/* Subtle top specular edge reflection */}
      <div className="absolute inset-x-6 top-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-400/30 dark:via-[#00C8E8]/40 to-transparent pointer-events-none" />
      {children}
    </div>
  );
};
