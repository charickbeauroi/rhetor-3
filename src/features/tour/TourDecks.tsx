import { motion } from 'framer-motion';
import { useEffect, useState, type ReactNode } from 'react';
import { useReducedMotion } from '@/app/hooks';
import { CardBackDesign, CardDetails, DefaultFront, type CardFace } from '@/components/Card3D';

/** Taille réelle d'une carte de l'app ; on la réduit avec `scale`. */
const W = 300;
const H = 400;

const SAGACE: CardFace = {
  term: '« Je pense, donc je suis. »',
  kind: 'citation',
  level: 'courant',
  author: 'René Descartes',
  work: 'Discours de la méthode',
};
const MELANCOLIE: CardFace = {
  term: 'En dépit de',
  kind: 'formule',
  level: 'soutenu',
  functions: ['enchainer', 'renforcer'],
  definition: 'Malgré, sans tenir compte de ce qui fait obstacle.',
  context: 'Pour montrer qu’on a avancé malgré une difficulté.',
  examples: ['En dépit de la crise, notre équipe a tenu ses engagements.'],
};
const DEPIT: CardFace = { term: 'Au gré de', kind: 'formule', level: 'soutenu' };
const DEPIT_BACK: CardFace = {
  ...DEPIT,
  definition: 'Selon les variations de, en se laissant porter par.',
  examples: ['Au gré de ses voyages, il a tissé des amitiés.'],
};
const ACERBE: CardFace = { term: 'A fortiori', kind: 'formule', level: 'soutenu' };

/** Une vraie carte de l'app, en taille réelle, réduite à l'échelle voulue. */
function RealCard({ scale, children }: { scale: number; children: ReactNode }) {
  return (
    <div style={{ width: W * scale, height: H * scale }}>
      <div
        className="pointer-events-none origin-top-left overflow-hidden rounded-[28px] bg-surface"
        style={{
          width: W,
          height: H,
          transform: `scale(${scale})`,
          boxShadow: '0 30px 60px -20px rgb(0 0 0 / 0.28), 0 4px 14px rgb(0 0 0 / 0.06)',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** Premier écran : recto à gauche, dos au centre, verso à droite, qui montent dans la lueur. */
export function WelcomeDeck() {
  const cards = [
    {
      key: 'recto',
      x: -108,
      y: 40,
      r: -10,
      s: 0.5,
      z: 1,
      d: 0.12,
      el: <DefaultFront card={SAGACE} />,
    },
    {
      key: 'verso',
      x: 108,
      y: 40,
      r: 10,
      s: 0.5,
      z: 1,
      d: 0.2,
      el: <CardDetails card={MELANCOLIE} />,
    },
    { key: 'dos', x: 0, y: 0, r: 0, s: 0.6, z: 2, d: 0.04, el: <CardBackDesign /> },
  ];
  return (
    <div className="relative h-[330px] w-[100vw] max-w-[440px] translate-y-[44px]" aria-hidden>
      {cards.map((c) => (
        <motion.div
          key={c.key}
          className="absolute left-1/2 top-0"
          style={{ zIndex: c.z, marginLeft: (-W * c.s) / 2 }}
          initial={{ opacity: 0, x: c.x * 0.4, y: c.y + 90, rotate: 0 }}
          animate={{ opacity: 1, x: c.x, y: c.y, rotate: c.r }}
          transition={{ type: 'spring', stiffness: 170, damping: 22, delay: c.d }}
        >
          <RealCard scale={c.s}>{c.el}</RealCard>
        </motion.div>
      ))}
    </div>
  );
}

/** « Révise à ton rythme » : une pile ; la carte du dessus se retourne, puis glisse. */
export function ReviewDeck() {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0); // 0 recto · 1 verso · 2 glisse
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setTimeout(
      () => {
        if (step === 2) {
          setStep(0);
          setRound((r) => r + 1);
        } else setStep(step + 1);
      },
      step === 0 ? 1500 : step === 1 ? 2200 : 650,
    );
    return () => clearTimeout(t);
  }, [step, reduce]);

  const s = 0.6;
  const fronts = [DEPIT, ACERBE];
  const top = fronts[round % 2];
  const topBack =
    round % 2 === 0
      ? DEPIT_BACK
      : {
          ...ACERBE,
          definition: 'À plus forte raison.',
          examples: ['Chaque voix compte, a fortiori ici.'],
        };
  return (
    <div className="relative h-[330px] w-[260px] translate-y-[36px]" aria-hidden>
      {/* Cartes du dessous, légèrement décalées */}
      {[2, 1].map((k) => (
        <div
          key={k}
          className="absolute left-1/2 top-0"
          style={{
            marginLeft: (-W * s) / 2,
            transform: `translateY(${k * -12}px) scale(${1 - k * 0.05}) rotate(${k === 2 ? -4 : 3}deg)`,
            zIndex: 3 - k,
          }}
        >
          <RealCard scale={s}>
            <CardBackDesign />
          </RealCard>
        </div>
      ))}
      <motion.div
        key={round}
        className="absolute left-1/2 top-0 z-10"
        style={{ marginLeft: (-W * s) / 2, perspective: 1200 }}
        initial={{ opacity: 0, y: -10, scale: 0.95 }}
        animate={
          step === 2
            ? { opacity: 0, x: 220, rotate: 14, y: 0, scale: 1 }
            : { opacity: 1, x: 0, rotate: 0, y: 0, scale: 1 }
        }
        transition={{ type: 'spring', stiffness: 200, damping: 26 }}
      >
        <motion.div
          style={{ transformStyle: 'preserve-3d', width: W * s, height: H * s }}
          animate={{ rotateY: step >= 1 ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 120, damping: 18 }}
        >
          <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
            <RealCard scale={s}>
              <DefaultFront card={top} />
            </RealCard>
          </div>
          <div
            className="absolute inset-0"
            style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
          >
            <RealCard scale={s}>
              <CardDetails card={topBack} />
            </RealCard>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
