import { useEffect, useRef } from 'react';
import { useTheme } from '@/context/ThemeContext';

interface AuroraCanvasProps {
  paused?: boolean;
}

/**
 * Larger-than-life volumetric aurora + flowing silk light waves canvas
 * in MentorLink's Emerald & Saffron Gold palette (zero distracting dot clusters).
 * Freezes cleanly when `paused` is true or `prefers-reduced-motion: reduce` matches.
 */
export default function AuroraCanvas({ paused = false }: AuroraCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { isDark } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = motionQuery.matches;
    let rafId = 0;
    let width = 0;
    let height = 0;
    let time = 0;
    const pointer = { x: -9999, y: -9999, active: false };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (t: number, animatePositions: boolean) => {
      ctx.clearRect(0, 0, width, height);

      // 1. Volumetric Aurora Orbs
      const orbs = isDark
        ? [
            {
              x: width * (0.24 + Math.sin(t * 0.45) * 0.16),
              y: height * (0.26 + Math.cos(t * 0.35) * 0.14),
              r: Math.max(width, height) * 0.52,
              c0: 'rgba(16, 185, 129, 0.30)',
              c1: 'rgba(5, 150, 105, 0.08)',
            },
            {
              x: width * (0.76 + Math.cos(t * 0.38) * 0.14),
              y: height * (0.38 + Math.sin(t * 0.3) * 0.15),
              r: Math.max(width, height) * 0.46,
              c0: 'rgba(234, 179, 8, 0.22)',
              c1: 'rgba(202, 138, 4, 0.05)',
            },
            {
              x: width * (0.48 + Math.sin(t * 0.26) * 0.18),
              y: height * (0.78 + Math.cos(t * 0.28) * 0.12),
              r: Math.max(width, height) * 0.48,
              c0: 'rgba(52, 211, 153, 0.16)',
              c1: 'rgba(6, 95, 70, 0.03)',
            },
          ]
        : [
            {
              x: width * (0.24 + Math.sin(t * 0.45) * 0.14),
              y: height * (0.24 + Math.cos(t * 0.35) * 0.12),
              r: Math.max(width, height) * 0.5,
              c0: 'rgba(5, 150, 105, 0.22)',
              c1: 'rgba(16, 185, 129, 0.05)',
            },
            {
              x: width * (0.78 + Math.cos(t * 0.38) * 0.12),
              y: height * (0.38 + Math.sin(t * 0.3) * 0.14),
              r: Math.max(width, height) * 0.46,
              c0: 'rgba(234, 179, 8, 0.22)',
              c1: 'rgba(250, 204, 21, 0.04)',
            },
            {
              x: width * (0.5 + Math.sin(t * 0.26) * 0.16),
              y: height * (0.8 + Math.cos(t * 0.28) * 0.1),
              r: Math.max(width, height) * 0.46,
              c0: 'rgba(45, 83, 55, 0.14)',
              c1: 'rgba(45, 83, 55, 0.02)',
            },
          ];

      for (const orb of orbs) {
        const grad = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.r);
        grad.addColorStop(0, orb.c0);
        grad.addColorStop(0.55, orb.c1);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Flowing Silk Light Ribbons across uppermost stage (pure wave geometry, no circle dots)
      const waves = [
        { amp: 46, freq: 0.0042, speed: 1.1, yBase: height * 0.24, color: isDark ? 'rgba(16, 185, 129, 0.28)' : 'rgba(5, 150, 105, 0.20)', lw: 2.2 },
        { amp: 62, freq: 0.0031, speed: -0.85, yBase: height * 0.34, color: isDark ? 'rgba(250, 204, 21, 0.24)' : 'rgba(180, 83, 9, 0.16)', lw: 1.8 },
        { amp: 40, freq: 0.0054, speed: 1.45, yBase: height * 0.46, color: isDark ? 'rgba(52, 211, 153, 0.20)' : 'rgba(5, 150, 105, 0.14)', lw: 1.5 },
        { amp: 52, freq: 0.0026, speed: 0.7, yBase: height * 0.62, color: isDark ? 'rgba(16, 185, 129, 0.14)' : 'rgba(202, 138, 4, 0.12)', lw: 1.35 },
      ];

      for (const wv of waves) {
        ctx.beginPath();
        for (let x = 0; x <= width; x += 20) {
          const ptrBoost =
            pointer.active && animatePositions
              ? Math.max(0, 1 - Math.hypot(x - pointer.x, wv.yBase - pointer.y) / 280) * 38
              : 0;
          const y =
            wv.yBase +
            Math.sin(x * wv.freq + t * wv.speed) * (wv.amp + ptrBoost) +
            Math.cos(x * wv.freq * 0.5 - t * 0.6) * 18;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = wv.color;
        ctx.lineWidth = wv.lw;
        ctx.stroke();
      }
    };

    const tick = () => {
      if (!paused && !reduced) {
        time += 0.015;
        drawFrame(time, true);
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handleMotionChange = (e: MediaQueryListEvent) => {
      reduced = e.matches;
      if (reduced && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      drawFrame(time, false);
      if (!reduced && !paused && !rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    resize();
    drawFrame(time, !paused && !reduced);
    if (!paused && !reduced) {
      rafId = window.requestAnimationFrame(tick);
    }

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave);
    motionQuery.addEventListener('change', handleMotionChange);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerleave', handlePointerLeave);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, [isDark, paused]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 w-full h-full z-0"
    />
  );
}
