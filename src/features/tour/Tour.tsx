import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CloudOff,
  FileSpreadsheet,
  Flame,
  FolderClosed,
  LayoutGrid,
  LifeBuoy,
  Search,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { create } from 'zustand';
import { useReducedMotion, useSettings } from '@/app/hooks';
import { updateSettings } from '@/db/repo';
import { BadgeCarousel } from './BadgeCarousel';
import { ReviewDeck, WelcomeDeck } from './TourDecks';

/** Ouverture manuelle de la visite (depuis le Guide). */
export const useTour = create<{ open: boolean; show: () => void; hide: () => void }>((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));

/* ───────────── Petites illustrations animées ───────────── */

function MiniCard({
  children,
  className = '',
  delay = 0,
  rotate = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  rotate?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16, rotate: rotate * 1.6 }}
      animate={{ opacity: 1, y: 0, rotate }}
      transition={{ type: 'spring', stiffness: 220, damping: 22, delay }}
      className={`relative flex flex-col items-center justify-center rounded-[20px] bg-surface text-center shadow-float ${className}`}
    >
      <span className="pointer-events-none absolute inset-1.5 rounded-[15px] border border-accent/25" />
      {children}
    </motion.div>
  );
}

function FlipDemo() {
  const reduce = useReducedMotion();
  const [back, setBack] = useState(false);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setBack((b) => !b), 1800);
    return () => clearInterval(t);
  }, [reduce]);
  return (
    <div className="relative h-[190px] w-[144px]" style={{ perspective: 900 }}>
      <motion.div
        className="relative h-full w-full"
        style={{ transformStyle: 'preserve-3d' }}
        animate={{ rotateY: back ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 120, damping: 16 }}
      >
        <div
          className="absolute inset-0 flex flex-col items-center justify-center rounded-[20px] bg-surface p-3 shadow-float"
          style={{ backfaceVisibility: 'hidden' }}
        >
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[9px] font-semibold uppercase text-accent">
            Mot
          </span>
          <span className="term-font mt-3 text-[24px] text-term">affable</span>
          <span className="mt-1 text-[10px] italic text-muted">adjectif</span>
          <Volume2 size={13} className="absolute bottom-3 right-3 text-muted" />
        </div>
        <div
          className="absolute inset-0 flex flex-col items-center justify-center rounded-[20px] bg-surface p-4 shadow-float"
          style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
        >
          <span className="term-font text-[15px] text-term">affable</span>
          <span className="mt-2 text-[11px] leading-snug text-definition">
            Qui accueille les autres avec douceur et gentillesse.
          </span>
          <span className="mt-2 text-[10px] italic leading-snug text-muted">
            « Le libraire, affable, conseille ses clients. »
          </span>
        </div>
      </motion.div>
    </div>
  );
}

function Chip({ children, on = false }: { children: ReactNode; on?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${on ? 'bg-accent text-accent-ink' : 'bg-surface text-muted shadow-soft'}`}
    >
      {children}
    </span>
  );
}

const SLIDES: {
  title: string;
  text: string;
  art: ReactNode;
  glow?: boolean;
  /** Posé sur la lueur, devant les cartes. */
  overlay?: ReactNode;
}[] = [
  {
    title: 'Bienvenue dans Rhetor III',
    text: 'Une phrase à la fois, tu enrichis tes discours : des citations sûres, des formules utiles, des exemples prêts à dire.',
    art: <WelcomeDeck />,
    glow: true,
  },
  {
    title: 'Touche une carte pour la retourner',
    text: 'Le recto montre la phrase et son auteur. Le verso donne son sens, quand l’employer et un exemple. Le bouton 🔊 te la fait entendre.',
    art: <FlipDemo />,
  },
  {
    title: 'Tes cartes du jour',
    text: 'Chaque jour, de nouvelles phrases t’attendent sur l’accueil. ✓ pour garder une carte, glisse pour passer. Avec le bouton « + Ajouter », demande à l’IA ce que tu veux : « des citations pour conclure un hommage ».',
    art: (
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <MiniCard className="h-[150px] w-[116px]">
            <span className="term-font text-[19px] text-term">éphémère</span>
          </MiniCard>
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.5, type: 'spring' }}
            className="absolute -right-3 -top-3 flex h-9 w-9 items-center justify-center rounded-full bg-accent text-accent-ink shadow-float"
          >
            <Check size={18} />
          </motion.span>
        </div>
        <div className="rounded-2xl bg-surface px-3 py-2 text-[11px] text-muted shadow-soft">
          <Sparkles size={12} className="mr-1 inline text-accent" />
          des citations pour conclure un hommage
        </div>
      </div>
    ),
  },
  {
    title: 'Ajoute tes propres phrases',
    text: 'Écris une phrase, même entendue au détour d’une conversation : l’IA complète ce qui manque, sans toucher à ce que tu as écrit. Donne aussi toute une liste à l’IA, ou colle le code CSV d’une autre IA, même hors ligne.',
    art: (
      <div className="flex items-center gap-3">
        <MiniCard className="h-[140px] w-[108px]">
          <span className="term-font text-[17px] text-term">vétuste</span>
          <span className="mt-2 flex items-center gap-1 text-[10px] text-accent">
            <Sparkles size={11} /> Compléter
          </span>
        </MiniCard>
        <motion.div
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
          className="flex h-[110px] w-[96px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-accent/40 bg-surface text-accent"
        >
          <FileSpreadsheet size={30} />
          <span className="mt-2 text-[10px] font-medium">Excel · CSV</span>
        </motion.div>
      </div>
    ),
  },
  {
    title: 'Range et retrouve tout',
    text: 'Dossiers, citations, formules ou récents : à toi de choisir. Cherche une phrase ou un auteur. Un appui long sur une carte (clic droit sur ordinateur) la met en favori.',
    art: (
      <div className="flex w-[250px] flex-col gap-2.5">
        <div className="flex items-center gap-2 rounded-2xl bg-surface px-3 py-2 text-[11px] text-muted shadow-soft">
          <Search size={13} /> gentil
        </div>
        <div className="flex gap-1.5">
          <Chip on>
            <FolderClosed size={11} /> Dossiers
          </Chip>
          <Chip>Mots</Chip>
          <Chip>Récents</Chip>
        </div>
        <div className="relative">
          <div className="rounded-2xl bg-surface p-3 shadow-soft">
            <span className="term-font text-[16px] text-term">affable</span>
            <span className="ml-2 text-[10px] text-muted">≈ aimable</span>
          </div>
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.6, type: 'spring', stiffness: 300, damping: 22 }}
            className="glass absolute -bottom-9 right-0 flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-medium shadow-float"
          >
            <Star size={13} className="text-accent" fill="currentColor" /> Ajouter aux favoris
          </motion.div>
        </div>
      </div>
    ),
  },
  {
    title: 'Révise à ton rythme',
    text: 'Choisis des types, des dossiers, des étiquettes ou un import, et de 10 à 50 cartes. Retourne, glisse, et recommence la série quand tu veux.',
    art: <ReviewDeck />,
    glow: true,
    overlay: (
      <span className="rounded-full bg-surface px-3 py-1 text-[12px] font-medium tabular-nums text-muted shadow-soft">
        7 / 20
      </span>
    ),
  },
  {
    title: 'Le concours général',
    text: 'Chaque jour, le même examen pour tous les joueurs : rapidité et séries rapportent des points, et le classement se joue au jour, à la semaine et au mois. L’entraînement, lui, est libre et sans limite.',
    art: (
      <div className="flex flex-col items-center gap-3">
        <div className="flex items-center gap-2 rounded-2xl bg-accent px-4 py-3 text-accent-ink shadow-float">
          <Trophy size={18} />
          <span className="text-[13px] font-semibold">Concours général</span>
        </div>
        <div className="flex gap-2">
          <Chip>+15 pts</Chip>
          <Chip>
            <Flame size={11} className="text-accent" /> 7 jours
          </Chip>
          <Chip on>1er</Chip>
        </div>
      </div>
    ),
  },
  {
    title: 'Défie tes amis',
    text: 'Dans Jouer, crée un défi de 10 questions et envoie le lien sur WhatsApp. Chacun joue les mêmes questions, et le classement du défi dit qui a gagné.',
    art: (
      <div className="flex items-center gap-3">
        <MiniCard className="h-[120px] w-[96px]" rotate={-6}>
          <Swords size={26} className="text-accent" />
          <span className="mt-2 text-[11px] font-semibold">Défi</span>
        </MiniCard>
        <motion.div
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col gap-1.5"
        >
          <Chip on>Toi · 9/10</Chip>
          <Chip>Ami · 7/10</Chip>
        </motion.div>
      </div>
    ),
  },
  {
    title: 'Gagne des badges',
    text: 'Fais défiler les neuf badges, du bronze jusqu’au trophée Rhetor. Certains se perdent si tu relâches : à toi de les reconquérir. Retrouve-les à tout moment dans la vitrine, depuis Statistiques.',
    art: <BadgeCarousel />,
  },
  {
    title: 'Trois apps, un seul compte',
    text: 'Rhetor III marche aussi sans connexion. Le bouton des apps, en haut, ouvre Rhetor I, II et III avec le même compte. Un souci ou une idée ? Paramètres › Aide et signalement.',
    art: (
      <div className="flex gap-3">
        {[
          [CloudOff, 'Hors ligne'],
          [LayoutGrid, 'Trois apps'],
          [LifeBuoy, 'Aide'],
        ].map(([Icon, label], i) => {
          const I = Icon as typeof CloudOff;
          return (
            <motion.div
              key={label as string}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.1 }}
              className="flex h-[96px] w-[80px] flex-col items-center justify-center gap-2 rounded-2xl bg-surface text-accent shadow-soft"
            >
              <I size={24} />
              <span className="text-[10.5px] font-medium text-muted">{label as string}</span>
            </motion.div>
          );
        })}
      </div>
    ),
  },
];

/** Version de la visite : en l'augmentant, elle se rouvre une fois pour tout le monde. */
const TOUR_VERSION = 2;

/**
 * Visite guidée : s'ouvre une fois après l'accueil (et à chaque nouvelle version), puis depuis le Guide.
 */
export function Tour() {
  const s = useSettings();
  const manual = useTour((t) => t.open);
  const hide = useTour((t) => t.hide);
  const open = manual || (s.onboardingDone && (s.tourVersion ?? 0) < TOUR_VERSION);
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);

  useEffect(() => {
    if (open) setI(0);
  }, [open]);

  const close = () => {
    hide();
    if ((s.tourVersion ?? 0) < TOUR_VERSION) void updateSettings({ tourVersion: TOUR_VERSION });
  };
  const go = (n: number) => {
    setDir(n > i ? 1 : -1);
    setI(Math.max(0, Math.min(SLIDES.length - 1, n)));
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(i + 1);
      else if (e.key === 'ArrowLeft') go(i - 1);
      else if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const slide = SLIDES[i];
  const last = i === SLIDES.length - 1;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-0 backdrop-blur-sm sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-label="Visite guidée"
        >
          <motion.div
            initial={{ y: 30, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="relative flex h-full w-full flex-col overflow-hidden bg-bg sm:h-[640px] sm:max-w-[440px] sm:rounded-[32px] sm:shadow-float"
          >
            <button
              className="btn-icon absolute right-3 top-3 z-10 pt-safe"
              onClick={close}
              aria-label="Fermer la visite"
            >
              <X size={20} />
            </button>
            <div
              className="relative flex h-[46%] min-h-[280px] items-center justify-center overflow-hidden"
              style={{
                background:
                  'radial-gradient(120% 90% at 50% 20%, rgb(var(--accent-soft)) 0%, rgb(var(--bg)) 75%)',
              }}
            >
              <AnimatePresence mode="wait" custom={dir}>
                <motion.div
                  key={i}
                  custom={dir}
                  initial={{ opacity: 0, x: dir * 40 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: dir * -40 }}
                  transition={{ duration: 0.25 }}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.2}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -50) go(i + 1);
                    else if (info.offset.x > 50) go(i - 1);
                  }}
                >
                  {slide.art}
                </motion.div>
              </AnimatePresence>
              {/* Lueur posée devant le bas de l'image : des ellipses floutées (pas de dégradé
                  linéaire), les cartes y entrent et le texte s'y pose. */}
              <div
                className={`pointer-events-none absolute inset-0 z-20 transition-opacity duration-500 ${slide.glow ? 'opacity-100' : 'opacity-0'}`}
                aria-hidden
              >
                <span className="tour-glow tour-glow-base" />
                <span className="tour-glow tour-glow-tint" />
                <span className="tour-glow tour-glow-core" />
              </div>
              {slide.overlay && (
                <div className="pointer-events-none absolute inset-x-0 bottom-5 z-30 flex justify-center">
                  {slide.overlay}
                </div>
              )}
            </div>
            <div className="flex flex-1 flex-col px-7 pb-safe pt-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="flex-1"
                  aria-live="polite"
                >
                  <div className="text-[12px] font-semibold uppercase tracking-[0.12em] text-accent">
                    {i + 1} / {SLIDES.length}
                  </div>
                  <h2 className="term-font mt-2 text-[27px] font-medium leading-tight">
                    {slide.title}
                  </h2>
                  <p className="mt-3 text-[15.5px] leading-relaxed text-muted">{slide.text}</p>
                </motion.div>
              </AnimatePresence>
              <div className="mb-5 mt-4 flex items-center justify-center gap-1.5" aria-hidden>
                {SLIDES.map((_, k) => (
                  <button
                    key={k}
                    onClick={() => go(k)}
                    tabIndex={-1}
                    className={`h-1.5 rounded-full transition-all ${k === i ? 'w-6 bg-accent' : 'w-1.5 bg-ink/15'}`}
                  />
                ))}
              </div>
              <div className="flex gap-3 pb-5">
                {i > 0 ? (
                  <button className="btn-ghost flex-1 bg-ink/5" onClick={() => go(i - 1)}>
                    Retour
                  </button>
                ) : (
                  <button className="btn-ghost flex-1 bg-ink/5" onClick={close}>
                    Passer
                  </button>
                )}
                <button
                  className="btn-primary flex-[1.4]"
                  onClick={() => (last ? close() : go(i + 1))}
                  autoFocus
                >
                  {last ? 'C’est parti' : 'Suivant'}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
