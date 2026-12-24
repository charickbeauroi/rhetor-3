import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronRight, Globe2 } from 'lucide-react';
import { useReducedMotion } from '@/app/hooks';
import { pts, readLocal, untilNextDay, type LocalContest } from './contest';

/** Accès au concours mondial (Accueil et Jouer) : à faire, ou résultat du jour. */
export function ContestCard() {
  const reduce = useReducedMotion();
  const [local, setLocal] = useState<LocalContest | null>(() => readLocal());
  useEffect(() => {
    const on = () => setLocal(readLocal());
    window.addEventListener('rhetor-concours', on);
    window.addEventListener('focus', on);
    return () => {
      window.removeEventListener('rhetor-concours', on);
      window.removeEventListener('focus', on);
    };
  }, []);
  const done = local?.done === true;
  return (
    <Link
      to="/concours"
      className="relative flex items-center gap-4 overflow-hidden rounded-[24px] p-5 text-white shadow-float transition hover:-translate-y-0.5 active:scale-[0.99]"
      style={{
        background: 'radial-gradient(130% 160% at 0% 0%, #2a2540 0%, #16141f 60%), #16141f',
      }}
    >
      <span
        className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full opacity-40 blur-2xl"
        style={{ background: 'rgb(var(--accent))' }}
      />
      <motion.span
        className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
        style={{ background: 'linear-gradient(135deg, #f6d67a, #e9b730)', color: '#3a2a00' }}
        animate={reduce || done ? undefined : { rotate: [0, -8, 8, 0] }}
        transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 2 }}
      >
        <Globe2 size={24} />
      </motion.span>
      <span className="relative flex-1">
        <span className="block text-[12px] font-semibold uppercase tracking-[0.12em] text-[#f6d67a]">
          Concours mondial
        </span>
        <span className="block text-[16px] font-semibold">
          {done
            ? `Fait : ${pts(local?.score ?? 0)} pts${local?.rank ? ` · ${local.rank}e` : ''}`
            : 'L’examen du jour t’attend'}
        </span>
        <span className="block text-[13px] text-white/70">
          {done
            ? `Classement définitif à minuit · prochain dans ${untilNextDay()}`
            : 'Le même pour tout le monde · podium et classement'}
        </span>
      </span>
      <ChevronRight size={18} className="relative text-white/60" />
    </Link>
  );
}
