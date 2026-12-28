import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/app/hooks';

export type SwipeDir = 'left' | 'right';

interface Props<T> {
  items: T[];
  getKey: (item: T) => string;
  render: (item: T, isTop: boolean) => ReactNode;
  onSwipe?: (item: T, dir: SwipeDir) => void;
  /** Direction de sortie de la dernière carte retirée (pour l'animation). */
  exitDir?: SwipeDir;
  canSwipe?: boolean;
  hintLeft?: string;
  hintRight?: string;
}

function TopCard({
  children,
  onSwipe,
  canSwipe,
  hintLeft,
  hintRight,
}: {
  children: ReactNode;
  onSwipe?: (d: SwipeDir) => void;
  canSwipe: boolean;
  hintLeft?: string;
  hintRight?: string;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-12, 12]);
  const leftOpacity = useTransform(x, [-140, -40], [1, 0]);
  const rightOpacity = useTransform(x, [40, 140], [0, 1]);
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (!onSwipe) return;
    if (info.offset.x > 120 || info.velocity.x > 600) onSwipe('right');
    else if (info.offset.x < -120 || info.velocity.x < -600) onSwipe('left');
  };
  return (
    <motion.div
      className="absolute inset-0"
      style={{ x, rotate, touchAction: 'pan-y' }}
      drag={canSwipe && onSwipe ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.9}
      onDragEnd={onDragEnd}
    >
      {children}
      {hintLeft && (
        <motion.div
          style={{ opacity: leftOpacity }}
          className="pointer-events-none absolute right-5 top-5 z-10 rounded-full bg-ink/80 px-3 py-1 text-[13px] font-semibold text-bg"
        >
          {hintLeft}
        </motion.div>
      )}
      {hintRight && (
        <motion.div
          style={{ opacity: rightOpacity }}
          className="pointer-events-none absolute left-5 top-5 z-10 rounded-full bg-accent px-3 py-1 text-[13px] font-semibold text-accent-ink"
        >
          {hintRight}
        </motion.div>
      )}
    </motion.div>
  );
}

/** Pile de cartes superposées (décalage + échelle), glisser pour passer à la suivante. */
export function CardStack<T>({
  items,
  getKey,
  render,
  onSwipe,
  exitDir = 'right',
  canSwipe = true,
  hintLeft,
  hintRight,
}: Props<T>) {
  const reduce = useReducedMotion();
  const visible = items.slice(0, 3);
  return (
    <div className="relative mx-auto mt-8 aspect-[3/4] w-full max-w-[300px] sm:max-w-[340px]">
      <AnimatePresence custom={exitDir}>
        {visible
          .map((item, i) => {
            const isTop = i === 0;
            return (
              <motion.div
                key={getKey(item)}
                className="absolute inset-0"
                style={{ zIndex: 10 - i, transformOrigin: '50% 100%', transformPerspective: 900 }}
                // La carte se pose : elle sort du flou, légèrement inclinée, puis se pose avec un ressort.
                initial={{ scale: 0.9, y: 46, rotateX: 26, opacity: 0, filter: 'blur(8px)' }}
                animate={{
                  scale: 1 - i * 0.05,
                  y: i * -30,
                  rotateX: 0,
                  opacity: i > 2 ? 0 : 1 - i * 0.12,
                  filter: 'blur(0px)',
                  transitionEnd: { filter: 'none' },
                }}
                variants={{
                  out: (dir: SwipeDir) =>
                    reduce
                      ? { opacity: 0, transition: { duration: 0.2 } }
                      : {
                          x: dir === 'right' ? 420 : -420,
                          rotate: dir === 'right' ? 14 : -14,
                          opacity: 0,
                          transition: { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] },
                        },
                }}
                custom={exitDir}
                exit="out"
                transition={{
                  type: 'spring',
                  stiffness: 260,
                  damping: 22,
                  filter: { duration: 0.5, ease: 'easeOut' },
                  opacity: { duration: 0.4 },
                }}
                aria-hidden={!isTop}
              >
                {isTop ? (
                  <TopCard
                    canSwipe={canSwipe}
                    onSwipe={onSwipe ? (d) => onSwipe(item, d) : undefined}
                    hintLeft={hintLeft}
                    hintRight={hintRight}
                  >
                    {render(item, true)}
                  </TopCard>
                ) : (
                  <div className="pointer-events-none absolute inset-0">{render(item, false)}</div>
                )}
              </motion.div>
            );
          })
          .reverse()}
      </AnimatePresence>
    </div>
  );
}
