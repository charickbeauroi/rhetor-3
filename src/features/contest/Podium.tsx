import { motion } from 'framer-motion';
import { Crown } from 'lucide-react';
import { useReducedMotion } from '@/app/hooks';
import { pts, type BoardRow } from './contest';

export const MEDAL = ['#e9b730', '#aeb7c4', '#c98a55'] as const;

/** Initiales d'un nom de joueur (pour les pastilles). */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const s = parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] ?? '?').slice(0, 2);
  return s.toUpperCase();
}

export function Badge({ name, rank, size = 44 }: { name: string; rank?: number; size?: number }) {
  const ring = rank && rank <= 3 ? MEDAL[rank - 1] : undefined;
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        boxShadow: ring ? `0 0 0 3px ${ring}` : undefined,
      }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/** Podium animé : les marches montent (2e, 1er, 3e), puis les joueurs s'y posent. */
export function Podium({ rows }: { rows: BoardRow[] }) {
  const reduce = useReducedMotion();
  const order = [1, 0, 2].filter((i) => rows[i]);
  const heights = [132, 96, 72];
  return (
    <div className="flex items-end justify-center gap-3 pt-6" aria-label="Podium">
      {order.map((i, k) => {
        const r = rows[i];
        const delay = reduce ? 0 : [0.25, 0, 0.45][i];
        return (
          <div key={r.rank} className="flex w-[30%] max-w-[150px] flex-col items-center">
            <motion.div
              initial={reduce ? false : { opacity: 0, y: -24, scale: 0.6 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18, delay: delay + 0.45 }}
              className="relative mb-2 flex flex-col items-center"
            >
              {i === 0 && (
                <motion.span
                  className="absolute -top-6"
                  style={{ color: MEDAL[0] }}
                  animate={reduce ? undefined : { y: [0, -4, 0], rotate: [-6, 6, -6] }}
                  transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <Crown size={24} fill="currentColor" />
                </motion.span>
              )}
              <Badge name={r.name} rank={r.rank} size={i === 0 ? 60 : 50} />
              <span
                className={`mt-2 max-w-full truncate text-center text-[14px] font-semibold ${r.me ? 'text-accent' : ''}`}
              >
                {r.name}
                {r.me ? ' (toi)' : ''}
              </span>
              <span className="text-[12.5px] tabular-nums text-muted">{pts(r.total)} pts</span>
            </motion.div>
            <motion.div
              className="relative w-full overflow-hidden rounded-t-2xl"
              style={{
                height: heights[i],
                transformOrigin: 'bottom',
                background: `linear-gradient(180deg, ${MEDAL[i]} 0%, ${MEDAL[i]}b0 100%)`,
              }}
              initial={reduce ? false : { scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ type: 'spring', stiffness: 120, damping: 16, delay }}
            >
              {!reduce && (
                <motion.span
                  className="absolute inset-y-0 w-1/3 -skew-x-12 bg-white/35"
                  initial={{ x: '-150%' }}
                  animate={{ x: '400%' }}
                  transition={{ duration: 1.4, delay: delay + 0.9 + k * 0.1, ease: 'easeInOut' }}
                />
              )}
              <span className="term-font absolute inset-x-0 top-2 text-center text-[34px] font-semibold text-white drop-shadow-sm">
                {r.rank}
              </span>
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}
