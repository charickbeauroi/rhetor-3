import { RotateCcw } from 'lucide-react';
import type { BadgeId } from '@/db/types';
import { badgeById, badgeImage, type BadgeState } from './badges';

/**
 * Médaille d'un badge. Obtenu : en couleur. Pas encore gagné : gris argenté (relief et
 * ombre conservés). Perdu : gris argenté et petite pastille « à reconquérir » dessous.
 */
export function BadgeArt({
  id,
  state,
  size = 96,
  className = '',
}: {
  id: BadgeId;
  state: BadgeState;
  size?: number;
  className?: string;
}) {
  const h = (size * 180) / 160;
  return (
    <div className={`relative mx-auto ${className}`} style={{ width: size, height: h }}>
      <img
        src={badgeImage(id)}
        alt={`Badge ${badgeById(id).name}`}
        width={size}
        height={h}
        draggable={false}
        className={`h-full w-full select-none ${state === 'obtenu' ? 'badge-on' : 'badge-silver'}`}
      />
      {state === 'perdu' && (
        <span
          className="absolute -bottom-1 left-1/2 flex -translate-x-1/2 items-center justify-center rounded-full bg-surface text-accent shadow-soft"
          style={{ width: Math.max(18, size * 0.2), height: Math.max(18, size * 0.2) }}
          aria-hidden
        >
          <RotateCcw size={Math.max(11, size * 0.11)} strokeWidth={2.4} />
        </span>
      )}
    </div>
  );
}
