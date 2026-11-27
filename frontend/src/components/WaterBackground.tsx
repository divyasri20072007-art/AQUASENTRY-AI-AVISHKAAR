import React, { useEffect, useRef } from 'react';
import { useTheme } from '../hooks/useThemeContext';

interface Particle {
  x: number;
  y: number;
  radius: number;
  depth: number; // 1 (far), 2 (mid), 3 (near)
  speedY: number;
  speedX: number;
  baseOpacity: number;
  pulseSpeed: number;
  pulsePhase: number;
  colorType: 'cyan' | 'teal' | 'white';
}

interface WaveConfig {
  amplitude: number;
  frequency: number;
  phase: number;
  speed: number;
  baseYPct: number;
  colorLight: string;
  colorDark: string;
}

export const WaterBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { isDark } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let isReducedMotion = mediaQuery.matches;
    const handleMotionChange = (e: MediaQueryListEvent) => {
      isReducedMotion = e.matches;
    };
    mediaQuery.addEventListener('change', handleMotionChange);

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Multi-layer depth particles (near, mid, far parallax)
    const particleCount = Math.min(50, Math.max(25, Math.floor(width / 36)));
    const particles: Particle[] = Array.from({ length: particleCount }, () => {
      const depth = Math.random() < 0.35 ? 1 : Math.random() < 0.7 ? 2 : 3;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius: depth === 1 ? Math.random() * 1.5 + 0.8 : depth === 2 ? Math.random() * 2.2 + 1.2 : Math.random() * 3.5 + 2.0,
        depth,
        speedY: -(depth * 0.12 + Math.random() * 0.2),
        speedX: (Math.random() - 0.5) * (depth * 0.15),
        baseOpacity: depth === 1 ? 0.2 : depth === 2 ? 0.4 : 0.6,
        pulseSpeed: Math.random() * 0.02 + 0.01,
        pulsePhase: Math.random() * Math.PI * 2,
        colorType: Math.random() < 0.5 ? 'cyan' : Math.random() < 0.8 ? 'teal' : 'white',
      };
    });

    // 4 Flowing wave ribbons
    const waves: WaveConfig[] = [
      {
        amplitude: 34,
        frequency: 0.0014,
        phase: 0,
        speed: 0.006,
        baseYPct: 0.84,
        colorLight: 'rgba(2, 132, 199, 0.04)',
        colorDark: 'rgba(0, 200, 232, 0.038)',
      },
      {
        amplitude: 26,
        frequency: 0.002,
        phase: 1.8,
        speed: 0.009,
        baseYPct: 0.89,
        colorLight: 'rgba(13, 148, 136, 0.04)',
        colorDark: 'rgba(24, 214, 192, 0.035)',
      },
      {
        amplitude: 18,
        frequency: 0.0028,
        phase: 3.6,
        speed: 0.014,
        baseYPct: 0.93,
        colorLight: 'rgba(56, 189, 248, 0.05)',
        colorDark: 'rgba(14, 165, 233, 0.045)',
      },
      {
        amplitude: 12,
        frequency: 0.0036,
        phase: 5.2,
        speed: 0.018,
        baseYPct: 0.97,
        colorLight: 'rgba(14, 165, 233, 0.06)',
        colorDark: 'rgba(0, 200, 232, 0.055)',
      },
    ];

    let t = 0;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // 1. Underwater Caustics & Sunbeam Sweeps
      if (!isReducedMotion) {
        const sweep1 = Math.sin(t * 0.0008) * 120;
        const grad1 = ctx.createLinearGradient(
          width * 0.2 + sweep1,
          0,
          width * 0.55 + sweep1 * 0.5,
          height
        );
        if (isDark) {
          grad1.addColorStop(0, 'rgba(0, 200, 232, 0.03)');
          grad1.addColorStop(0.4, 'rgba(24, 214, 192, 0.015)');
          grad1.addColorStop(1, 'rgba(7, 24, 39, 0)');
        } else {
          grad1.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
          grad1.addColorStop(0.5, 'rgba(14, 165, 233, 0.012)');
          grad1.addColorStop(1, 'rgba(248, 250, 252, 0)');
        }
        ctx.fillStyle = grad1;
        ctx.fillRect(0, 0, width, height);

        // Secondary counter-sweeping light ray
        const sweep2 = Math.cos(t * 0.0006) * 100;
        const grad2 = ctx.createLinearGradient(
          width * 0.7 + sweep2,
          0,
          width * 0.45 + sweep2 * 0.3,
          height * 0.8
        );
        if (isDark) {
          grad2.addColorStop(0, 'rgba(0, 200, 232, 0.02)');
          grad2.addColorStop(0.6, 'rgba(14, 165, 233, 0.01)');
          grad2.addColorStop(1, 'transparent');
        } else {
          grad2.addColorStop(0, 'rgba(13, 148, 136, 0.025)');
          grad2.addColorStop(0.6, 'rgba(56, 189, 248, 0.01)');
          grad2.addColorStop(1, 'transparent');
        }
        ctx.fillStyle = grad2;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Translucent undulating water waves
      waves.forEach((wave) => {
        if (!isReducedMotion) {
          wave.phase += wave.speed;
        }
        ctx.beginPath();
        const baseY = height * wave.baseYPct;
        ctx.moveTo(0, height);
        ctx.lineTo(0, baseY);

        for (let x = 0; x <= width; x += 14) {
          const y = baseY + Math.sin(x * wave.frequency + wave.phase) * wave.amplitude;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = isDark ? wave.colorDark : wave.colorLight;
        ctx.fill();
      });

      // 3. Multi-depth floating particles with glowing auras
      particles.forEach((p) => {
        if (!isReducedMotion) {
          p.y += p.speedY;
          p.x += p.speedX;
          p.pulsePhase += p.pulseSpeed;

          if (p.y < -15) {
            p.y = height + 15;
            p.x = Math.random() * width;
          }
          if (p.x < -15) p.x = width + 15;
          if (p.x > width + 15) p.x = -15;
        }

        const opacity = p.baseOpacity * (0.8 + Math.sin(p.pulsePhase) * 0.25);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);

        let fill = '';
        let glow = '';
        if (isDark) {
          if (p.colorType === 'cyan') {
            fill = `rgba(0, 200, 232, ${opacity})`;
            glow = 'rgba(0, 200, 232, 0.5)';
          } else if (p.colorType === 'teal') {
            fill = `rgba(24, 214, 192, ${opacity})`;
            glow = 'rgba(24, 214, 192, 0.4)';
          } else {
            fill = `rgba(241, 247, 252, ${opacity * 0.7})`;
            glow = 'rgba(241, 247, 252, 0.3)';
          }
        } else {
          if (p.colorType === 'cyan') {
            fill = `rgba(2, 132, 199, ${opacity * 0.8})`;
            glow = 'rgba(2, 132, 199, 0.3)';
          } else if (p.colorType === 'teal') {
            fill = `rgba(13, 148, 136, ${opacity * 0.75})`;
            glow = 'rgba(13, 148, 136, 0.25)';
          } else {
            fill = `rgba(56, 189, 248, ${opacity * 0.6})`;
            glow = 'rgba(56, 189, 248, 0.2)';
          }
        }

        ctx.fillStyle = fill;
        ctx.shadowColor = glow;
        ctx.shadowBlur = p.depth === 3 ? 6 : 3;
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      t += 1;
      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      mediaQuery.removeEventListener('change', handleMotionChange);
    };
  }, [isDark]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden transition-colors duration-500"
    >
      {/* Dynamic theme gradient background */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ${
          isDark
            ? 'bg-gradient-to-br from-[#071827] via-[#091F35] to-[#081C2E]'
            : 'bg-gradient-to-br from-slate-50 via-sky-50/50 to-cyan-50/40'
        }`}
      />

      {/* Atmospheric radial ambient light pools */}
      <div
        className={`absolute -top-36 -left-36 w-[480px] h-[480px] rounded-full blur-[100px] transition-opacity duration-700 ${
          isDark ? 'bg-cyan-500/12' : 'bg-sky-400/15'
        }`}
      />
      <div
        className={`absolute -bottom-36 -right-36 w-[560px] h-[560px] rounded-full blur-[110px] transition-opacity duration-700 ${
          isDark ? 'bg-teal-500/12' : 'bg-cyan-400/15'
        }`}
      />

      {/* Parallax water waves and glowing micro-bubbles canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full" />
    </div>
  );
};
