import React from 'react';

export interface GlowButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  loading?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const GlowButton: React.FC<GlowButtonProps> = ({
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  className = '',
  children,
  disabled,
  ...props
}) => {
  const sizeClass =
    size === 'sm'
      ? 'px-3 py-1.5 text-xs rounded-xl'
      : size === 'lg'
      ? 'px-6 py-3.5 text-sm sm:text-base rounded-2xl'
      : 'px-4 py-2.5 text-xs sm:text-sm rounded-xl';

  const variantClass =
    variant === 'primary'
      ? 'bg-gradient-to-r from-cyan-500 via-sky-600 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-white font-bold shadow-lg shadow-cyan-500/25 hover:shadow-cyan-400/40 border border-cyan-300/40'
      : variant === 'secondary'
      ? 'bg-slate-100 dark:bg-[#102B40] text-slate-800 dark:text-[#F1F7FC] hover:bg-slate-200 dark:hover:bg-[#163854] font-semibold border border-slate-300/80 dark:border-cyan-900/60 shadow-xs'
      : variant === 'danger'
      ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white font-bold shadow-lg shadow-rose-600/25 border border-rose-400/30'
      : 'bg-transparent text-slate-700 dark:text-[#A7BACB] hover:text-cyan-600 dark:hover:text-[#00C8E8] hover:bg-cyan-500/10 font-semibold';

  return (
    <button
      disabled={disabled || loading}
      className={`group relative inline-flex items-center justify-center gap-2 overflow-hidden transition-all duration-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 shimmer-sweep ${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {loading ? (
        <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin shrink-0" />
      ) : (
        icon && <span className="transition-transform duration-300 group-hover:scale-110">{icon}</span>
      )}
      <span className="relative z-10">{children}</span>
    </button>
  );
};
