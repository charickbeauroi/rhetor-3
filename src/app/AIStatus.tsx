import { useLiveQuery } from 'dexie-react-hooks';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { db } from '@/db/db';
import { useSession } from './sessionStore';
import { usePremium } from '@/features/premium/premium';
import { QuotaChip } from '@/features/premium/QuotaPanel';

/** Pastille du fournisseur IA actif (vert), en pause (ambre) ou aucun (rouge). */
export function AIStatus({
  compact,
  onColor,
  className = '',
  empty = null,
}: {
  empty?: ReactNode;
  compact?: boolean;
  onColor?: boolean;
  className?: string;
}) {
  const providers = useLiveQuery(() => db.providers.toArray(), []);
  const active = useSession((s) => s.activeProvider);
  const premium = usePremium();
  const now = Date.now();
  if (!providers) return null;
  if (!providers.length && premium)
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] ${className} ${onColor ? 'text-white/85' : 'text-muted'}`}
        title="IA de l’équipe Rhetor"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-success" />
        {!compact && <span>IA Rhetor</span>}
        <QuotaChip onColor={onColor} />
      </span>
    );
  if (!providers.length) return <>{empty}</>;
  const usable = providers
    .filter((p) => p.enabled && !p.invalid && (!p.pausedUntil || p.pausedUntil <= now))
    .sort((a, b) => a.priority - b.priority);
  const paused = providers.some(
    (p) => p.enabled && (p.invalid || (p.pausedUntil && p.pausedUntil > now)),
  );
  const label =
    active && usable.some((p) => p.label === active) ? active : (usable[0]?.label ?? 'Aucune IA');
  return (
    <NavLink
      to="/parametres#ia"
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] ${className} ${
        onColor ? 'text-white/85 hover:bg-white/15' : 'text-muted hover:bg-ink/5'
      }`}
      title={paused ? 'Une clé est en pause' : 'Fournisseur IA actif'}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${usable.length ? (paused ? 'bg-amber-400' : 'bg-success') : 'bg-danger'}`}
      />
      {!compact && <span className="max-w-[120px] truncate">{label}</span>}
    </NavLink>
  );
}
