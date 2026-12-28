import { motion } from 'framer-motion';
import { useReducedMotion } from '@/app/hooks';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** Compteur qui roule : les chiffres défilent comme sur un compteur mécanique jusqu’à la valeur. */
export function RollingNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const reduce = useReducedMotion();
  const text = value.toLocaleString('fr-FR') + suffix;
  if (reduce) return <>{text}</>;
  const chars = [...text];
  return (
    <>
      <span className="sr-only">{text}</span>
      <span className="inline-flex leading-none" aria-hidden>
        {chars.map((c, i) => {
          const key = chars.length - i;
          if (!/\d/.test(c))
            return (
              <span key={key} className="whitespace-pre">
                {c}
              </span>
            );
          return (
            <span key={key} className="inline-block h-[1em] overflow-hidden">
              <motion.span
                className="flex flex-col"
                initial={{ y: 0 }}
                animate={{ y: `-${Number(c)}em` }}
                transition={{ duration: 1.5, delay: i * 0.09, ease: [0.16, 1, 0.3, 1] }}
              >
                {DIGITS.map((d) => (
                  <span key={d} className="h-[1em]">
                    {d}
                  </span>
                ))}
              </motion.span>
            </span>
          );
        })}
      </span>
    </>
  );
}
