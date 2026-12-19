import type { CSSProperties } from 'react';
import type { BadgeId } from '@/db/types';
import { BadgeArt } from './BadgeArt';
import { badgeImage, type BadgeState } from './badges';

/** Petite étoile à quatre branches. */
function Spark({ size, color, style }: { size: number; color: string; style: CSSProperties }) {
  const r = size / 2;
  const w = size * 0.16;
  return (
    <svg
      className="sc-spark"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={style}
      aria-hidden
    >
      <path
        d={`M${r} 0 Q${r + w} ${r - w} ${size} ${r} Q${r + w} ${r + w} ${r} ${size} Q${r - w} ${r + w} 0 ${r} Q${r - w} ${r - w} ${r} 0Z`}
        fill={color}
      />
    </svg>
  );
}

/** Positions fixes (en %) des étincelles autour du badge. */
const SPARKS: [number, number, number, number][] = [
  [12, 18, 14, 0],
  [84, 14, 10, 0.8],
  [90, 52, 12, 1.6],
  [8, 60, 9, 2.2],
  [24, 86, 11, 1.1],
  [74, 84, 13, 2.6],
  [50, 6, 8, 1.9],
  [36, 30, 7, 0.4],
  [66, 28, 8, 2.9],
];

/** Étoiles fixes du ciel de nuit (trophée Rhetor). */
const STARS: [number, number, number][] = [
  [6, 10, 1.6],
  [18, 32, 1.1],
  [30, 8, 1.3],
  [44, 20, 0.9],
  [58, 6, 1.5],
  [70, 18, 1.1],
  [86, 9, 1.7],
  [94, 30, 1],
  [10, 48, 1.2],
  [90, 58, 1.4],
  [4, 76, 1],
  [22, 92, 1.3],
  [80, 90, 1.1],
  [96, 82, 1.5],
  [52, 96, 0.9],
  [38, 70, 0.8],
  [64, 74, 1],
];

/** Fond de nuit étoilée, pour le trophée Rhetor. */
export function NightSky({ className = '' }: { className?: string }) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 ${className}`}
      style={{
        background: 'radial-gradient(120% 90% at 50% 30%, #2f2860 0%, #1a1636 55%, #0f0c22 100%)',
      }}
      aria-hidden
    >
      {STARS.map(([x, y, r], i) => (
        <span
          key={i}
          className="sc-spark absolute rounded-full bg-white"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            width: r * 2,
            height: r * 2,
            animationDelay: `${(i * 0.37) % 3}s`,
            animationDuration: `${2.6 + (i % 4) * 0.6}s`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * Le badge mis en scène : lueur douce qui respire, étincelles, éclat qui passe sur la
 * médaille. `night` : version trophée (lueur dorée, étincelles dorées).
 */
export function BadgeStage({
  id,
  state,
  size,
  night = false,
}: {
  id: BadgeId;
  state: BadgeState;
  size: number;
  night?: boolean;
}) {
  const h = (size * 180) / 160;
  const on = state === 'obtenu';
  const glow = night
    ? 'radial-gradient(circle, rgba(241,207,115,0.75) 0%, rgba(241,207,115,0) 70%)'
    : on
      ? 'radial-gradient(circle, rgb(var(--accent) / 0.45) 0%, rgb(var(--accent) / 0) 70%)'
      : 'radial-gradient(circle, rgb(var(--muted) / 0.35) 0%, rgb(var(--muted) / 0) 70%)';
  const spark = night ? '#f1cf73' : on ? 'rgb(var(--accent))' : 'rgb(var(--muted))';
  const mask = `url(${badgeImage(id)})`;
  return (
    <div className="relative" style={{ width: size * 1.7, height: h * 1.35 }}>
      <div
        className="sc-glow"
        style={{ width: size * 1.45, height: size * 1.45, background: glow }}
      />
      {SPARKS.map(([x, y, s, d], i) => (
        <Spark
          key={i}
          size={s * (size / 200) * 1.6}
          color={spark}
          style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }}
        />
      ))}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="sc-float relative" style={{ width: size, height: h }}>
          <BadgeArt id={id} state={state} size={size} />
          <div className="sc-sheen" style={{ WebkitMaskImage: mask, maskImage: mask }} />
        </div>
      </div>
    </div>
  );
}
