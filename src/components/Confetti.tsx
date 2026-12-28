import { useEffect, useRef } from 'react';
import { useReducedMotion } from '@/app/hooks';

const LETTERS = 'éàèùçâêôœ«»?!AaRrÉ';

/** Pluie de lettres pour célébrer : accents et guillemets tombent au lieu de confettis (~3 s). */
export function Confetti({ fire }: { fire: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const cv = ref.current;
    if (!fire || reduce || !cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = (cv.width = innerWidth * dpr);
    const H = (cv.height = innerHeight * dpr);
    const css = getComputedStyle(document.documentElement);
    const accent = css.getPropertyValue('--accent').trim().split(/\s+/).join(',') || '109,91,208';
    const colors = [`rgb(${accent})`, `rgba(${accent},0.55)`, '#f2c14e', `rgba(${accent},0.8)`];
    const count = Math.round(Math.min(90, 40 + innerWidth / 14));
    const parts = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * W,
      y: -20 * dpr - Math.random() * H * 0.45,
      vy: (2 + Math.random() * 2.5) * dpr,
      sway: Math.random() * Math.PI * 2,
      size: (16 + Math.random() * 18) * dpr,
      a: (Math.random() - 0.5) * 0.6,
      va: (Math.random() - 0.5) * 0.06,
      ch: LETTERS[i % LETTERS.length],
      c: colors[Math.floor(Math.random() * colors.length)],
    }));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = (t - start) / 3200;
      ctx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.vy += 0.06 * dpr;
        p.y += p.vy;
        p.sway += 0.03;
        p.a += p.va;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - Math.pow(Math.max(0, k - 0.55) / 0.45, 2));
        ctx.translate(p.x + Math.sin(p.sway) * 14 * dpr, p.y);
        ctx.rotate(p.a);
        ctx.fillStyle = p.c;
        ctx.font = `600 ${p.size}px Fraunces, 'Playfair Display', Georgia, serif`;
        ctx.fillText(p.ch, 0, 0);
        ctx.restore();
      }
      if (k < 1) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fire, reduce]);
  return (
    <canvas
      ref={ref}
      className="pointer-events-none fixed inset-0 z-[60] h-full w-full"
      aria-hidden
    />
  );
}
