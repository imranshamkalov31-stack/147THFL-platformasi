import React, { useEffect, useRef } from 'react';
import { useSchool } from '../context/SchoolContext';

interface Snowflake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  driftSpeed: number;
  driftPhase: number;
  driftAmp: number;
  rotation: number;
  rotationSpeed: number;
  alpha: number;
  isCrystal: boolean;
}

function drawCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rotation: number,
  strokeStyle: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = Math.max(1.1, r * 0.22);
  ctx.lineCap = 'round';

  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    // Tiny side branches
    ctx.moveTo(0, -r * 0.58);
    ctx.lineTo(-r * 0.28, -r * 0.8);
    ctx.moveTo(0, -r * 0.58);
    ctx.lineTo(r * 0.28, -r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

export const NewYearSnow: React.FC = () => {
  const { theme, snowEnabled, isAssessmentLockActive } = useSchool();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    if (!snowEnabled || isAssessmentLockActive) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const flakeCount = width < 640 ? 48 : 80;
    const flakes: Snowflake[] = Array.from({ length: flakeCount }, (_, idx) => {
      const isCrystal = idx % 3 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: isCrystal ? 5 + Math.random() * 4 : 2.2 + Math.random() * 2.8,
        speedY: 0.65 + Math.random() * 1.15,
        driftSpeed: 0.008 + Math.random() * 0.015,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: 0.45 + Math.random() * 0.85,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.02,
        alpha: 0.58 + Math.random() * 0.36,
        isCrystal,
      };
    });

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const isDark = themeRef.current === 'dark';

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.driftPhase += f.driftSpeed;
        f.y += f.speedY;
        f.x += Math.sin(f.driftPhase) * f.driftAmp;
        f.rotation += f.rotationSpeed;

        if (f.y - f.r > height + 8) {
          f.y = -f.r - 6;
          f.x = Math.random() * width;
        }
        if (f.x > width + f.r + 8) f.x = -f.r - 4;
        else if (f.x < -f.r - 8) f.x = width + f.r + 4;

        if (f.isCrystal) {
          const strokeColor = isDark
            ? `rgba(255, 255, 255, ${f.alpha.toFixed(3)})`
            : `rgba(92, 140, 228, ${(f.alpha * 0.88).toFixed(3)})`;
          drawCrystal(ctx, f.x, f.y, f.r, f.rotation, strokeColor);
        } else {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = isDark
            ? `rgba(248, 251, 255, ${f.alpha.toFixed(3)})`
            : `rgba(116, 162, 240, ${(f.alpha * 0.78).toFixed(3)})`;
          ctx.fill();
          if (!isDark) {
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r * 0.48, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${(f.alpha * 0.92).toFixed(3)})`;
            ctx.fill();
          }
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(rafId);
      } else {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [snowEnabled, isAssessmentLockActive]);

  if (!snowEnabled || isAssessmentLockActive) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="no-print fixed inset-0 pointer-events-none z-40 print:hidden"
    />
  );
};
