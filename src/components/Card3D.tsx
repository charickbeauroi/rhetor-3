import { canSpeak, speak } from '@/lib/speech';
import { useCardMenu, type CardMenuTarget } from '@/features/cardmenu/store';
import { useLongPress } from '@/features/cardmenu/useLongPress';
import { Logo } from './Logo';
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { ChevronDown, Star, Volume2 } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import type { Card, FoldSection } from '@/db/types';
import { FUNCTION_LABEL, KIND_LABEL } from '@/lib/text';
import { findTermSpan } from '@/lib/normalize';
import { useReducedMotion, useSettings } from '@/app/hooks';
import { haptic } from '@/lib/haptics';

export type CardFace = Pick<Card, 'term' | 'kind' | 'level'> &
  Partial<
    Pick<
      Card,
      | 'pos'
      | 'definition'
      | 'examples'
      | 'synonyms'
      | 'origin'
      | 'register'
      | 'favorite'
      | 'videoRef'
      | 'context'
      | 'author'
      | 'work'
      | 'anecdote'
      | 'functions'
      | 'reflex'
    >
  >;

interface Props {
  card: CardFace;
  flipped?: boolean;
  onFlip?: (flipped: boolean) => void;
  /** Contenu personnalisé du recto (ex. jeu : définition au lieu du terme). */
  front?: ReactNode;
  back?: ReactNode;
  className?: string;
  interactive?: boolean;
  tilt?: boolean;
  label?: string;
  /** Réserve le coin haut-droit (bouton posé sur la carte). */
  cornerSpace?: boolean;
  /** Appui long / clic droit : bulle Favori, Partager, Utilise-le, Modifier. */
  menu?: CardMenuTarget;
}

export function Highlighted({ sentence, term }: { sentence: string; term: string }) {
  const span = findTermSpan(sentence, term);
  if (!span) return <>{sentence}</>;
  return (
    <>
      {sentence.slice(0, span[0])}
      <mark className="rounded bg-transparent font-medium text-highlight">
        {sentence.slice(span[0], span[1])}
      </mark>
      {sentence.slice(span[1])}
    </>
  );
}

export function KindBadge({ kind }: { kind: CardFace['kind'] }) {
  return (
    <span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-accent">
      {KIND_LABEL[kind]}
    </span>
  );
}

/** Petit bouton 🔊 : prononce le texte (ne retourne pas la carte). */
export function SpeakButton({
  text,
  label = 'Écouter la prononciation',
  size = 16,
  className = '',
}: {
  text: string;
  label?: string;
  size?: number;
  className?: string;
}) {
  if (!canSpeak || !text) return null;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-meta transition hover:bg-accent-soft hover:text-accent active:scale-90 ${className}`}
      onClick={(e) => {
        e.stopPropagation();
        speak(text);
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Volume2 size={size} strokeWidth={1.8} />
    </button>
  );
}

/** Décor F1 « Filet fin » : cadre fin intérieur et petits losanges sur les bords. */
export function F1Frame() {
  const dot = 'absolute h-1.5 w-1.5 rotate-45 bg-accent/40';
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <div className="absolute inset-2.5 rounded-[16px] border border-accent/25" />
      <span className={`${dot} left-[7px] top-10`} />
      <span className={`${dot} right-[7px] top-10`} />
      <span className={`${dot} bottom-10 left-[7px]`} />
      <span className={`${dot} bottom-10 right-[7px]`} />
    </div>
  );
}

/** Ornement « — ◆ — » sous le mot. */
export function Ornament({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-2 ${className}`} aria-hidden>
      <span className="h-px w-9 bg-accent/35" />
      <span className="h-1.5 w-1.5 rotate-45 bg-accent/60" />
      <span className="h-px w-9 bg-accent/35" />
    </div>
  );
}

export function DefaultFront({ card }: { card: CardFace }) {
  const len = card.term.length;
  const size =
    len > 120
      ? 'text-[19px]'
      : len > 70
        ? 'text-[22px]'
        : len > 28
          ? 'text-[26px]'
          : len > 16
            ? 'text-[32px]'
            : 'text-[40px]';
  const tech = card.kind === 'technique';
  return (
    <div className="flex h-full flex-col items-center justify-center px-8 py-8 text-center">
      <F1Frame />
      <div className="absolute left-0 right-0 top-7 flex justify-center">
        <KindBadge kind={card.kind} />
      </div>
      {tech && (
        <div className="mb-2 text-[12px] font-medium uppercase tracking-[0.14em] text-meta">
          Situation
        </div>
      )}
      <h3 className={`term-font ${size} font-medium leading-[1.12] tracking-tight text-term`}>
        {card.term}
      </h3>
      <Ornament className="mt-4" />
      <Source card={card} className="mt-2.5" />
      <div className="absolute bottom-6 text-[11px] text-muted/60">
        {tech ? 'Toucher pour voir le réflexe' : 'Toucher pour retourner'}
      </div>
      <SpeakButton text={card.term} className="absolute bottom-3.5 right-3.5" />
      {card.favorite && (
        <Star
          size={15}
          className="absolute left-5 top-5 text-accent"
          fill="currentColor"
          aria-label="Favori"
        />
      )}
    </div>
  );
}

/** Ligne repliable du verso : discrète, dépliage fluide, ne retourne pas la carte. */
function Fold({
  label,
  hint,
  open,
  onToggle,
  children,
}: {
  label: string;
  hint?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[86%] border-t border-line/70">
      <button
        type="button"
        className="flex min-h-[40px] w-full items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-meta"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <span>{label}</span>
        {hint && !open && (
          <span className="font-normal normal-case tracking-normal opacity-70">· {hint}</span>
        )}
        <ChevronDown
          size={14}
          className={`shrink-0 transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="c"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pb-3">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Contenu détaillé d'une carte : le terme (en haut), la classe grammaticale, la définition,
 * puis exemples et synonymes repliables. Sert de verso (cartes du jour, révision, jeu)
 * et de recto dans la collection (variant « face »).
 */
export function CardDetails({
  card,
  cornerSpace,
  variant = 'back',
}: {
  card: CardFace;
  cornerSpace?: boolean;
  variant?: 'back' | 'face';
}) {
  const { openSections } = useSettings();
  const [open, setOpen] = useState<Record<FoldSection, boolean>>(openSections);
  const toggle = (k: FoldSection) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const n = card.examples?.length ?? 0;
  const face = variant === 'face';
  if (card.kind === 'technique')
    return <TechniqueDetails card={card} face={face} cornerSpace={cornerSpace} />;
  return (
    <div className="relative h-full">
      <F1Frame />
      <div
        className={`no-scrollbar relative h-full overflow-y-auto overflow-x-hidden overscroll-y-contain px-7 pb-5 text-center ${face ? 'pt-8' : 'pt-7'}`}
        /* Le verso défile en hauteur, mais un geste horizontal doit rester un « glisser » de
           carte : sans ceci, le défilement du verso capte le doigt sur écran tactile. */
        style={{ touchAction: 'pan-y' }}
      >
        <div className={cornerSpace ? 'px-8' : ''}>
          {face && (
            <div className="mb-3 flex justify-center">
              <KindBadge kind={card.kind} />
            </div>
          )}
          <h3
            className={`term-font font-medium leading-tight text-term ${
              card.term.length > 70 ? 'text-[18px]' : face ? 'text-[26px]' : 'text-[21px]'
            }`}
          >
            {card.term}
            <SpeakButton text={card.term} size={15} className="-my-2 ml-1 align-middle" />
          </h3>
          <Source card={card} className="mt-1" />
          {!!card.functions?.length && (
            <div className="mt-2 flex flex-wrap justify-center gap-1">
              {card.functions.map((f) => (
                <span
                  key={f}
                  className="rounded-full bg-accent/10 px-2 py-0.5 text-[10.5px] font-medium text-accent"
                >
                  {FUNCTION_LABEL[f]}
                </span>
              ))}
            </div>
          )}
        </div>
        <Ornament className="mt-3" />
        <p className="mx-auto mb-4 mt-4 max-w-[30ch] text-[16.5px] leading-relaxed text-definition">
          {card.definition || <span className="text-meta">Sens à compléter.</span>}
        </p>
        {!!card.context && (
          <Fold label="Contexte" open={open.context} onToggle={() => toggle('context')}>
            <p className="text-[14px] leading-relaxed text-example">{card.context}</p>
          </Fold>
        )}
        {n > 0 && (
          <Fold
            label="Exemples"
            hint={String(n)}
            open={open.examples}
            onToggle={() => toggle('examples')}
          >
            <ul className="space-y-2">
              {card.examples!.map((ex, i) => (
                <li key={i} className="text-[14px] italic leading-relaxed text-example">
                  <Highlighted sentence={ex} term={card.term} />
                  <SpeakButton
                    text={ex}
                    size={13}
                    label="Écouter l’exemple"
                    className="-my-2 ml-0.5 h-7 w-7 align-middle"
                  />
                </li>
              ))}
            </ul>
          </Fold>
        )}
        {!!card.anecdote && (
          <Fold label="Anecdote" open={open.anecdote} onToggle={() => toggle('anecdote')}>
            <p className="text-[14px] leading-relaxed text-example">{card.anecdote}</p>
          </Fold>
        )}
        {!!card.synonyms?.length && (
          <Fold
            label="Variantes"
            hint={card.synonyms[0]}
            open={open.synonyms}
            onToggle={() => toggle('synonyms')}
          >
            <p className="text-[14px] text-example">{card.synonyms.join(' · ')}</p>
          </Fold>
        )}
        <VideoSource card={card} />
      </div>
    </div>
  );
}

/** Capsule mémo : Situation → Réflexe → Clé → exemples, tout visible d'un coup d'œil. */
function TechniqueDetails({
  card,
  face,
  cornerSpace,
}: {
  card: CardFace;
  face: boolean;
  cornerSpace?: boolean;
}) {
  return (
    <div className="relative h-full">
      <F1Frame />
      <div
        className={`no-scrollbar relative h-full overflow-y-auto overflow-x-hidden overscroll-y-contain px-7 pb-5 text-center ${face ? 'pt-8' : 'pt-7'}`}
        style={{ touchAction: 'pan-y' }}
      >
        <div className={cornerSpace ? 'px-8' : ''}>
          {face && (
            <div className="mb-3 flex justify-center">
              <KindBadge kind={card.kind} />
            </div>
          )}
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-meta">
            Situation
          </div>
          <div className="mt-0.5 text-[15px] font-medium text-ink/80">{card.term}</div>
        </div>
        <Ornament className="mt-3" />
        <div className="mt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-meta">
          Réflexe
        </div>
        <h3
          className={`term-font font-medium leading-tight text-term ${face ? 'text-[30px]' : 'text-[27px]'}`}
        >
          {card.reflex || '—'}
        </h3>
        <div className="mx-auto mt-3 max-w-[30ch] rounded-2xl bg-accent-soft/60 px-4 py-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-meta">Clé</div>
          <p className="mt-0.5 text-[16px] font-medium leading-snug text-definition">
            {card.definition || <span className="text-meta">Clé à compléter.</span>}
          </p>
        </div>
        {!!card.examples?.length && (
          <ul className="mx-auto mt-4 max-w-[34ch] space-y-1.5 text-left">
            {card.examples.map((ex, i) => (
              <li key={i} className="flex gap-2 text-[13.5px] leading-snug text-example">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rotate-45 bg-accent/60" />
                <span>
                  {ex}
                  <SpeakButton
                    text={ex}
                    size={13}
                    label="Écouter l’exemple"
                    className="-my-2 ml-0.5 h-7 w-7 align-middle"
                  />
                </span>
              </li>
            ))}
          </ul>
        )}
        {!!card.context && (
          <p className="mx-auto mt-4 max-w-[32ch] text-[12.5px] italic leading-snug text-meta">
            {card.context}
          </p>
        )}
        <VideoSource card={card} />
      </div>
    </div>
  );
}

/** Source d'une citation : « — Auteur, Œuvre ». Rien pour une formule. */
export function Source({ card, className = '' }: { card: CardFace; className?: string }) {
  if (card.kind !== 'citation' || (!card.author && !card.work)) return null;
  return (
    <div className={`text-[12.5px] italic text-meta ${className}`}>
      — {[card.author, card.work].filter(Boolean).join(', ')}
    </div>
  );
}

/** Carte tirée d'une vidéo : lien vers le moment où le mot est dit. */
function VideoSource({ card }: { card: CardFace }) {
  const v = card.videoRef;
  if (!v) return null;
  const s = Math.max(0, Math.floor(v.t));
  const sep = v.url.includes('?') ? '&' : '?';
  return (
    <a
      href={`${v.url}${sep}t=${s}s`}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      className="mx-auto mt-3 flex max-w-[30ch] items-center justify-center gap-1.5 text-[12.5px] font-medium text-accent"
    >
      ▶ Écouter dans la vidéo ({Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')})
    </a>
  );
}

/** Verso par défaut. */
export function DefaultBack({ card, cornerSpace }: { card: CardFace; cornerSpace?: boolean }) {
  return <CardDetails card={card} cornerSpace={cornerSpace} />;
}

/** Dos D1 « Losanges » : treillis comme une carte à jouer, médaillon blanc, plume seule au centre. */
export function CardBackDesign() {
  const id = useId().replace(/:/g, '');
  return (
    <div className="relative h-full w-full bg-surface" aria-hidden>
      <div className="absolute inset-3 overflow-hidden rounded-[18px] bg-accent dark:bg-accent/70">
        <svg className="absolute inset-0 h-full w-full text-white">
          <defs>
            <pattern
              id={`p${id}`}
              width="16"
              height="16"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="16" height="16" fill="none" stroke="currentColor" strokeOpacity="0.22" />
              <circle cx="8" cy="8" r="1.4" fill="currentColor" fillOpacity="0.33" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#p${id})`} />
        </svg>
        <div className="absolute inset-1.5 rounded-[13px] border border-white/45" />
        <div className="absolute left-1/2 top-1/2 flex h-[148px] w-[112px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[50%] bg-surface shadow-soft">
          <div className="absolute inset-[6px] rounded-[50%] border border-accent/35" />
          <Logo variant="mark" className="h-[72px]" title="" />
        </div>
      </div>
    </div>
  );
}

/**
 * Carte 3D : flip sur l'axe Y, inclinaison qui suit le pointeur, reflet lumineux, ombre dynamique.
 * N'anime que transform / opacity. Mode « animations réduites » : fondu simple.
 */
export function Card3D({
  card,
  flipped: flippedProp,
  onFlip,
  front,
  back,
  className = '',
  interactive = true,
  tilt = true,
  label,
  cornerSpace,
  menu,
}: Props) {
  const openMenu = useCardMenu((m) => m.open);
  const { swallowClick, ...pressHandlers } = useLongPress(
    menu ? (x, y) => openMenu(menu, x, y) : undefined,
  );
  const reduce = useReducedMotion();
  const [inner, setInner] = useState(false);
  const flipped = flippedProp ?? inner;
  const sceneRef = useRef<HTMLDivElement>(null);

  const rot = useSpring(flipped ? 180 : 0, { stiffness: 170, damping: 22, mass: 0.9 });
  // Au repos, la carte est rendue « à plat » (sans transformation 3D) : le texte reste net
  // sur les écrans haute densité. La 3D ne sert que pendant la rotation.
  const [flat, setFlat] = useState(true);
  const [shown, setShown] = useState(flipped);
  const target = useRef(flipped ? 180 : 0);
  useEffect(() => {
    target.current = flipped ? 180 : 0;
    if (rot.get() === target.current) return;
    setFlat(false);
    rot.set(target.current);
  }, [flipped, rot]);
  useEffect(
    () =>
      rot.on('change', (v) => {
        // Rotation arrivée à 0° ou 180° et quasi immobile : retour au rendu à plat.
        const end = target.current;
        if (Math.abs(v - end) < 0.5 && Math.abs(rot.getVelocity()) < 5) {
          setShown(end === 180);
          setFlat(true);
        }
      }),
    [rot],
  );
  const settle = (v: number) => (Math.abs(v) < 0.05 ? 0 : v);
  const shadowX = useTransform(rot, (r) => Math.sin((r * Math.PI) / 180) * 28);
  const shadowScale = useTransform(rot, (r) => 1 - Math.abs(Math.sin((r * Math.PI) / 180)) * 0.18);
  const lift = useTransform(rot, (r) => settle(-Math.abs(Math.sin((r * Math.PI) / 180)) * 14));

  const tx = useMotionValue(0);
  const ty = useMotionValue(0);
  const rxSpring = useSpring(
    useTransform(ty, (v) => -v * 9),
    { stiffness: 300, damping: 30 },
  );
  const rySpring = useSpring(
    useTransform(tx, (v) => v * 11),
    { stiffness: 300, damping: 30 },
  );
  // Arrondi à 0 au repos : aucune transformation résiduelle, donc pas de flou.
  const rx = useTransform(rxSpring, settle);
  const ry = useTransform(rySpring, settle);

  const doFlip = (e?: { target: EventTarget | null }) => {
    if (!interactive) return;
    // Un bouton ou un lien posé sur la carte ne la retourne pas.
    const t = e?.target as HTMLElement | null;
    if (t?.closest?.('button, a, input, textarea, select')) return;
    haptic(6);
    const next = !flipped;
    if (flippedProp === undefined) setInner(next);
    onFlip?.(next);
  };

  const onMove = (e: PointerEvent) => {
    if (reduce || !tilt) return;
    const el = sceneRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    tx.set(px - 0.5);
    ty.set(py - 0.5);
    el.style.setProperty('--gx', `${(flipped ? 1 - px : px) * 100}%`);
    el.style.setProperty('--gy', `${py * 100}%`);
    el.style.setProperty('--go', '1');
  };
  const onLeave = () => {
    tx.set(0);
    ty.set(0);
    sceneRef.current?.style.setProperty('--go', '0');
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      doFlip();
    }
  };

  const frontNode = front ?? <DefaultFront card={card} />;
  const backNode = back ?? <DefaultBack card={card} cornerSpace={cornerSpace} />;

  return (
    <div
      ref={sceneRef}
      className={`card3d-scene relative aspect-[3/4] w-full select-none ${className}`}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      <motion.div
        className="card3d-shadow"
        style={reduce ? undefined : { x: shadowX, scaleX: shadowScale }}
        aria-hidden
      />
      <motion.div
        className="card3d-tilt h-full w-full"
        style={reduce ? undefined : { rotateX: rx, rotateY: ry, y: lift }}
      >
        <div
          role={interactive ? 'button' : undefined}
          tabIndex={interactive ? 0 : undefined}
          aria-pressed={interactive ? flipped : undefined}
          aria-label={
            label ??
            `Carte « ${card.term} ». ${flipped ? 'Verso affiché' : 'Recto affiché'}. Appuyer pour retourner.`
          }
          {...pressHandlers}
          onClick={(e) => {
            if (swallowClick?.()) return;
            doFlip(e);
          }}
          onKeyDown={(e) => {
            if (menu && (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10'))) {
              e.preventDefault();
              const r = e.currentTarget.getBoundingClientRect();
              openMenu(menu, r.left + r.width / 2, r.top + r.height / 3);
              return;
            }
            onKey(e);
          }}
          className={`h-full w-full rounded-[28px] ${interactive ? 'cursor-pointer' : ''}`}
        >
          {reduce ? (
            <div className="relative h-full w-full">
              <div
                className="card3d-face transition-opacity duration-300"
                style={{ opacity: flipped ? 0 : 1 }}
                aria-hidden={flipped}
              >
                {frontNode}
              </div>
              <div
                className="card3d-face transition-opacity duration-300"
                style={{ opacity: flipped ? 1 : 0, pointerEvents: flipped ? 'auto' : 'none' }}
                aria-hidden={!flipped}
              >
                {backNode}
              </div>
            </div>
          ) : (
            <motion.div className="card3d-inner" style={{ rotateY: flat ? 0 : rot }}>
              <div
                className="card3d-face"
                aria-hidden={flipped}
                style={flat ? { visibility: shown ? 'hidden' : 'visible' } : undefined}
              >
                {frontNode}
                <div className="card3d-glare" />
              </div>
              <div
                className={`card3d-face ${flat ? '' : 'card3d-back'}`}
                aria-hidden={!flipped}
                style={flat ? { visibility: shown ? 'visible' : 'hidden' } : undefined}
              >
                {backNode}
                <div className="card3d-glare" />
              </div>
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
