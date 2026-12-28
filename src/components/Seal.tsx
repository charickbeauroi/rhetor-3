import { motion } from 'framer-motion';
import { useReducedMotion } from '@/app/hooks';
import { NIB } from './Logo';

/** Le sceau : l’emblème de la plume s’appose avec du poids ; une onde marque l’impact. */
export function Seal({ color, size = 84 }: { color?: string; size?: number }) {
  const reduce = useReducedMotion();
  const base = color ?? 'rgb(var(--accent))';
  return (
    <div
      className="relative mx-auto mb-5 grid place-items-center"
      style={{ width: size, height: size }}
      aria-hidden
    >
      {!reduce && (
        <motion.span
          className="absolute inset-0 rounded-full border-2"
          style={{ borderColor: base }}
          initial={{ opacity: 0.8, scale: 0.9 }}
          animate={{ opacity: 0, scale: 1.9 }}
          transition={{ delay: 0.36, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        />
      )}
      <motion.span
        className="grid h-full w-full place-items-center rounded-full"
        style={{
          background: `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${base} 68%, white), ${base})`,
          boxShadow:
            'inset 0 -6px 14px rgba(0,0,0,.22), inset 0 6px 10px rgba(255,255,255,.25), 0 12px 26px -14px rgba(0,0,0,.45)',
        }}
        initial={reduce ? false : { scale: 1.8, rotate: -18, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 17, mass: 0.9 }}
      >
        <svg viewBox="52 52 51 86" style={{ height: size * 0.56 }}>
          <path d={NIB} fill="#fff" />
        </svg>
      </motion.span>
    </div>
  );
}
