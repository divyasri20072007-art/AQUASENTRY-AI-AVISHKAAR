import React from 'react';

export interface FloatingImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  float?: boolean;
  glow?: boolean;
  containerClassName?: string;
  imageClassName?: string;
}

export const FloatingImage: React.FC<FloatingImageProps> = ({
  float = true,
  glow = true,
  containerClassName = '',
  imageClassName = '',
  src,
  alt = '',
  ...props
}) => {
  const floatClass = float ? 'animate-image-float' : '';
  const glowClass = glow ? 'shadow-[0_12px_40px_rgba(0,200,232,0.18)] dark:shadow-[0_14px_45px_rgba(0,200,232,0.25)]' : '';

  return (
    <div
      className={`relative rounded-3xl overflow-hidden border border-slate-200/80 dark:border-cyan-900/40 transition-all duration-500 hover:scale-[1.02] ${glowClass} ${containerClassName}`}
    >
      <img
        src={src}
        alt={alt}
        className={`w-full h-full object-cover transition-transform duration-700 ease-out ${floatClass} ${imageClassName}`}
        {...props}
      />
      {/* Subtle aquatic gradient vignette */}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 via-transparent to-transparent pointer-events-none" />
    </div>
  );
};
