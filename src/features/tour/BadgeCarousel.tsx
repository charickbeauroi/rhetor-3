import { useRef, useState } from 'react';
import { BadgeStage, NightSky } from '@/features/progress/BadgeStage';
import { BADGES, RANK_LABEL } from '@/features/progress/badges';

/** Les neuf badges en couleur, à faire défiler soi-même, jusqu'au trophée Rhetor. */
export function BadgeCarousel() {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const onScroll = () => {
    const el = box.current;
    if (!el) return;
    setAt(Math.round(el.scrollLeft / 180));
  };
  return (
    <div className="flex w-[100vw] max-w-[440px] flex-col items-center">
      <div
        ref={box}
        onScroll={onScroll}
        onPointerDownCapture={(e) => e.stopPropagation()}
        className="no-scrollbar w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
        aria-label="Les badges, du bronze au trophée"
        tabIndex={0}
      >
        <div className="flex gap-3 pb-6 pt-3">
          <div className="w-[calc(50%-96px)] shrink-0" aria-hidden />
          {BADGES.map((b) => {
            const night = b.id === 'b9';
            return (
              <div
                key={b.id}
                className={`relative flex h-[244px] w-[168px] shrink-0 snap-center flex-col items-center overflow-hidden rounded-[24px] px-3 pb-3 text-center shadow-soft ${
                  night ? 'text-white' : 'bg-surface'
                }`}
              >
                {night && <NightSky />}
                <div className="relative -mb-3 -mt-1">
                  <BadgeStage id={b.id} state="obtenu" size={82} night={night} />
                </div>
                <span
                  className={`relative rounded-full px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] ${
                    night ? 'bg-white/10 text-[#f1cf73]' : 'bg-accent-soft text-accent'
                  }`}
                >
                  {RANK_LABEL[b.rank]}
                </span>
                <span
                  className={`term-font relative mt-1.5 text-[19px] leading-tight ${night ? 'text-[#f7e6b5]' : 'text-ink'}`}
                >
                  {b.name}
                </span>
                <span
                  className={`relative mt-1 line-clamp-3 text-[11px] leading-snug ${night ? 'text-white/80' : 'text-muted'}`}
                >
                  {b.criterion}
                </span>
              </div>
            );
          })}
          <div className="w-[calc(50%-96px)] shrink-0" aria-hidden />
        </div>
      </div>
      <div className="-mt-3 flex gap-1" aria-hidden>
        {BADGES.map((b, k) => (
          <span
            key={b.id}
            className={`h-1 rounded-full transition-all ${k === at ? 'w-4 bg-accent' : 'w-1 bg-ink/20'}`}
          />
        ))}
      </div>
    </div>
  );
}
