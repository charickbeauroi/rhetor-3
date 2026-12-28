import { useId } from 'react';
import { NIB } from './Logo';

/**
 * Niveau d’encre : la plume se remplit, avec une vague à la surface.
 * Avec `pct` (0–100), le niveau suit l’avancement réel ; sans, elle se remplit en boucle.
 */
export function InkNib({ pct, className = 'h-10' }: { pct?: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  // La plume va de y ≈ 53 (pointe haute) à 137 (base) : la surface de l’encre se place entre les deux.
  const surface =
    pct === undefined ? undefined : 137 - (Math.max(0, Math.min(100, pct)) / 100) * 84;
  return (
    <svg viewBox="52 52 51 86" className={`${className} shrink-0 overflow-visible`} aria-hidden>
      <defs>
        <clipPath id={`k${id}`}>
          <path d={NIB} />
        </clipPath>
      </defs>
      <path
        d={NIB}
        fill="rgb(var(--accent) / 0.12)"
        stroke="rgb(var(--accent) / 0.55)"
        strokeWidth="1.2"
      />
      <g clipPath={`url(#k${id})`}>
        <g
          className={surface === undefined ? 'ink-rise' : 'ink-level'}
          style={surface === undefined ? undefined : { transform: `translateY(${surface}px)` }}
        >
          <path
            className="ink-wave"
            fill="rgb(var(--accent))"
            d="M20 0q10 -4 20 0t20 0t20 0t20 0t20 0t20 0v120h-120z"
          />
        </g>
      </g>
    </svg>
  );
}
