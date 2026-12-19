import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import type { BadgeId } from '@/db/types';
import { useReducedMotion, useSettings } from '@/app/hooks';
import { ShareButtons } from '@/features/share/ShareButtons';
import { renderBadgeImage } from '@/features/share/images';
import { BadgeStage, NightSky } from './BadgeStage';
import { BADGES, formatPart, RANK_LABEL, stateOf, type Part } from './badges';
import { useProgress } from './useProgress';

/** Ouverture de la vitrine, sur un badge donné. */
export const useShowcase = create<{
  openId: BadgeId | null;
  show: (id?: BadgeId) => void;
  hide: () => void;
}>((set) => ({
  openId: null,
  show: (id = 'b1') => set({ openId: id }),
  hide: () => set({ openId: null }),
}));

const frDate = (t: number) =>
  new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

function PartRow({ part, night }: { part: Part; night: boolean }) {
  const ratio = Math.min(1, part.target ? part.value / part.target : 0);
  const ok = ratio >= 1;
  return (
    <div>
      <div
        className={`flex items-baseline justify-between text-[13.5px] tabular-nums ${night ? 'text-white/85' : 'text-ink/80'}`}
      >
        <span>{formatPart(part)}</span>
        {ok && <span className={night ? 'text-[#f1cf73]' : 'text-accent'}>✓</span>}
      </div>
      <div
        className={`mt-1.5 h-[5px] overflow-hidden rounded-full ${night ? 'bg-white/15' : 'bg-ink/10'}`}
      >
        <div
          className="h-full rounded-full transition-[width] duration-700"
          style={{
            width: `${Math.max(ratio * 100, ratio > 0 ? 4 : 0)}%`,
            background: night ? '#f1cf73' : 'rgb(var(--accent))',
          }}
        />
      </div>
    </div>
  );
}

/** Vitrine plein écran : les neuf badges en grand, à faire défiler. */
export function BadgeShowcase() {
  const openId = useShowcase((s) => s.openId);
  const hide = useShowcase((s) => s.hide);
  const settings = useSettings();
  const p = useProgress();
  const calm = useReducedMotion();
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const closeBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!openId) return;
    setI(
      Math.max(
        0,
        BADGES.findIndex((b) => b.id === openId),
      ),
    );
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const last = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => closeBtn.current?.focus(), 40);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prev;
      last?.focus?.();
    };
  }, [openId]);

  const go = (n: number) => {
    const k = Math.max(0, Math.min(BADGES.length - 1, n));
    if (k === i) return;
    setDir(k > i ? 1 : -1);
    setI(k);
  };

  useEffect(() => {
    if (!openId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(i + 1);
      else if (e.key === 'ArrowLeft') go(i - 1);
      else if (e.key === 'Escape') hide();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const history = settings.badges ?? {};
  const b = BADGES[i];
  const st = stateOf(b.id, history);
  const rec = history[b.id];
  const night = b.id === 'b9';
  const parts = p?.parts[b.id] ?? [];
  const vw = typeof window !== 'undefined' ? window.innerWidth : 400;
  const size = vw >= 1024 ? 240 : Math.min(210, vw * 0.48);

  return createPortal(
    <AnimatePresence>
      {openId && (
        <motion.div
          className={`fixed inset-0 z-[70] flex flex-col overflow-hidden ${calm ? 'sc-calm' : ''}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          role="dialog"
          aria-modal="true"
          aria-label="Vitrine des badges"
        >
          {/* Fond : doux et teinté, ou nuit étoilée pour le trophée */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(90% 70% at 50% 30%, rgb(var(--accent-soft)) 0%, rgb(var(--bg)) 70%)',
            }}
            aria-hidden
          />
          <AnimatePresence>
            {night && (
              <motion.div
                key="night"
                className="absolute inset-0"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45 }}
              >
                <NightSky />
              </motion.div>
            )}
          </AnimatePresence>

          <div
            className="relative z-10 flex items-center gap-3 px-5 lg:px-8"
            style={{ paddingTop: 'max(1rem, calc(env(safe-area-inset-top) + 0.5rem))' }}
          >
            <div className="flex-1">
              <div
                className={`text-[12px] font-semibold uppercase tracking-[0.14em] ${night ? 'text-[#f1cf73]' : 'text-accent'}`}
              >
                Vitrine des badges
              </div>
              <div className={`text-[13px] tabular-nums ${night ? 'text-white/60' : 'text-muted'}`}>
                {i + 1} / {BADGES.length}
              </div>
            </div>
            <button
              ref={closeBtn}
              className={`btn-icon ${night ? 'text-white hover:bg-white/10' : ''}`}
              onClick={hide}
              aria-label="Fermer la vitrine"
            >
              <X size={22} />
            </button>
          </div>

          <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center">
            <button
              className={`btn-icon absolute left-4 z-10 hidden lg:flex ${night ? 'text-white hover:bg-white/10' : ''} ${i === 0 ? 'invisible' : ''}`}
              onClick={() => go(i - 1)}
              aria-label="Badge précédent"
            >
              <ChevronLeft size={26} />
            </button>
            <AnimatePresence mode="wait" custom={dir}>
              <motion.div
                key={b.id}
                className="no-scrollbar flex h-full w-full max-w-md flex-col items-center overflow-y-auto px-6 pb-4 text-center"
                initial={{ opacity: 0, x: dir * 50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: dir * -50 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.25}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60 || info.velocity.x < -500) go(i + 1);
                  else if (info.offset.x > 60 || info.velocity.x > 500) go(i - 1);
                }}
                aria-live="polite"
              >
                <div className="my-auto flex w-full flex-col items-center py-2">
                  <BadgeStage id={b.id} state={st} size={size} night={night} />
                  <div
                    className={`mt-1 inline-flex items-center rounded-full px-3 py-1 text-[11.5px] font-semibold uppercase tracking-[0.12em] ${
                      night ? 'bg-white/10 text-[#f1cf73]' : 'bg-accent-soft text-accent'
                    }`}
                  >
                    {RANK_LABEL[b.rank]}
                  </div>
                  <h2
                    className={`term-font mt-3 text-[34px] font-medium leading-none ${night ? 'text-[#f7e6b5]' : ''}`}
                  >
                    {b.name}
                  </h2>
                  <div
                    className={`mt-2 flex items-center gap-1.5 text-[14px] font-medium ${
                      night ? 'text-white/75' : 'text-muted'
                    }`}
                  >
                    {st === 'perdu' && <RotateCcw size={14} />}
                    {st === 'obtenu'
                      ? `Obtenu le ${frDate(rec!.lastAt)}`
                      : st === 'perdu'
                        ? `Perdu le ${frDate(rec!.lostAt!)} · à reconquérir`
                        : 'À gagner'}
                  </div>
                  <p
                    className={`mt-4 max-w-sm text-[16px] leading-relaxed ${night ? 'text-white' : ''}`}
                  >
                    {b.criterion}
                  </p>
                  {st !== 'obtenu' && parts.length > 0 && (
                    <div className="mt-5 w-full max-w-xs space-y-3 text-left">
                      {parts.map((x, k) => (
                        <PartRow key={k} part={x} night={night} />
                      ))}
                    </div>
                  )}
                  <p
                    className={`mt-4 max-w-sm text-[13px] ${night ? 'text-white/55' : 'text-muted'}`}
                  >
                    {b.loss ?? 'Ce badge ne se perd jamais.'}
                  </p>
                  {st === 'obtenu' && rec && (
                    <div className="mt-5">
                      <ShareButtons
                        className={
                          night
                            ? 'btn min-h-[44px] bg-[#f1cf73] px-6 font-semibold text-[#1a1636]'
                            : 'btn-primary px-6'
                        }
                        label="Partager ce badge"
                        title="Partager mon badge"
                        fileName={`Rhetor-I-badge-${b.name.replace(/[^\p{L}\d]+/gu, '-')}`}
                        make={(f) => renderBadgeImage(b.id, rec.lastAt, f)}
                      />
                    </div>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
            <button
              className={`btn-icon absolute right-4 z-10 hidden lg:flex ${night ? 'text-white hover:bg-white/10' : ''} ${i === BADGES.length - 1 ? 'invisible' : ''}`}
              onClick={() => go(i + 1)}
              aria-label="Badge suivant"
            >
              <ChevronRight size={26} />
            </button>
          </div>

          <div className="pb-safe relative z-10 flex items-center justify-center gap-2 pt-3">
            {BADGES.map((x, k) => (
              <button
                key={x.id}
                onClick={() => go(k)}
                aria-label={x.name}
                aria-current={k === i}
                className="flex h-6 items-center"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all ${
                    k === i
                      ? `w-6 ${night ? 'bg-[#f1cf73]' : 'bg-accent'}`
                      : `w-1.5 ${night ? 'bg-white/30' : 'bg-ink/20'}`
                  }`}
                />
              </button>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
