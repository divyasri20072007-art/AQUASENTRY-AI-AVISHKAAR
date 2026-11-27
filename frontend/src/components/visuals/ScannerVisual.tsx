import React from 'react';
import { Camera, Crosshair, Eye, Scan } from 'lucide-react';

export interface ScannerVisualProps {
  label?: string;
  confidence?: string;
  className?: string;
  children?: React.ReactNode;
}

export const ScannerVisual: React.FC<ScannerVisualProps> = ({
  label = 'AquaVision CV Segmentation Active',
  confidence = 'High',
  className = '',
  children,
}) => {
  return (
    <div className={`relative rounded-3xl overflow-hidden border border-cyan-400/50 shadow-[0_0_30px_rgba(0,200,232,0.2)] group ${className}`}>
      {/* Background content / image */}
      {children}

      {/* Futuristic Target Reticles on 4 Corners */}
      <div className="absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 border-[#00C8E8] pointer-events-none z-20" />
      <div className="absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-[#00C8E8] pointer-events-none z-20" />
      <div className="absolute bottom-3 left-3 w-4 h-4 border-b-2 border-l-2 border-[#00C8E8] pointer-events-none z-20" />
      <div className="absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 border-[#00C8E8] pointer-events-none z-20" />

      {/* Sweeping Cyan Laser Scan Line */}
      <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-[#00C8E8] to-transparent shadow-[0_0_15px_#00C8E8] pointer-events-none z-20 animate-laser-scan" />

      {/* Live CV Detection HUD Badge */}
      <div className="absolute top-3 left-10 flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#071827]/80 text-[#00C8E8] border border-cyan-500/40 backdrop-blur-md z-20 text-[10px] font-mono font-bold pointer-events-none">
        <Scan className="h-3.5 w-3.5 animate-spin" style={{ animationDuration: '6s' }} />
        <span>{label}</span>
      </div>

      <div className="absolute bottom-3 right-10 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#071827]/80 text-emerald-400 border border-emerald-500/40 backdrop-blur-md z-20 text-[10px] font-mono font-bold pointer-events-none">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
        <span>CONF: {confidence}</span>
      </div>
    </div>
  );
};
