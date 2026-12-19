import { RotateCcw } from 'lucide-react';
import { ShareButtons } from '@/features/share/ShareButtons';
import { renderLevelImage } from '@/features/share/images';
import { levelOf, LEVELS } from './levels';

/**
 * Carte de niveau (N3) : la teinte profonde de la palette, texte blanc. Sur la barre, un
 * rond par niveau : plein quand il est atteint, vide sinon, avec un halo sur le niveau actuel.
 */
export function LevelCard({
  index,
  points,
  onReset,
}: {
  index: number;
  points: number;
  /** Si présent : bouton « Remettre à zéro » en haut à droite (avec confirmation). */
  onReset?: () => void;
}) {
  const lv = levelOf(points);
  const n = LEVELS.length - 1;
  const fill = Math.min(1, (index + (lv.next === null ? 0 : lv.progress)) / n);
  return (
    <section
      className="relative overflow-hidden rounded-[28px] px-6 pb-6 pt-6 text-white sm:px-7"
      style={{
        background:
          'radial-gradient(120% 140% at 0% 0%, rgb(255 255 255 / 0.1) 0%, transparent 55%), linear-gradient(135deg, rgb(var(--deep-a)) 0%, rgb(var(--deep-b)) 100%)',
        boxShadow: '0 18px 40px -18px rgb(var(--deep-b) / 0.55)',
      }}
    >
      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="absolute right-5 top-5 inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-white/85 ring-1 ring-inset ring-white/30 transition hover:bg-white/15 hover:text-white active:scale-95 sm:right-7"
          aria-label="Remettre toutes les statistiques à zéro"
        >
          <RotateCcw size={14} /> Remettre à zéro
        </button>
      )}
      <div className={`flex flex-wrap items-end gap-4 ${onReset ? 'pt-9 sm:pt-6' : ''}`}>
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/80">
            Niveau {index + 1} sur {LEVELS.length}
          </div>
          <div className="term-font mt-1.5 text-[38px] font-medium leading-none">{lv.name}</div>
          <div className="mt-2.5 text-[14.5px] text-white/90">
            {points.toLocaleString('fr-FR')} points
            {lv.next !== null &&
              ` · encore ${(lv.next - points).toLocaleString('fr-FR')} pour ${LEVELS[index + 1].name}`}
          </div>
        </div>
        <ShareButtons
          className="btn min-h-[42px] bg-white px-4 text-[14px] font-semibold text-[rgb(var(--deep-b))] hover:bg-white/90"
          label="Partager"
          title="Partager mon niveau"
          fileName={`Rhetor-I-niveau-${lv.name}`}
          make={(f) => renderLevelImage(index, points, f)}
        />
      </div>

      <div className="relative mx-[9px] mt-7 h-[4px] rounded-full bg-white/25" aria-hidden>
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-white"
          style={{ width: `${fill * 100}%` }}
        />
        {LEVELS.map((l, i) => {
          const reached = i <= index;
          return (
            <span
              key={l.name}
              className={`absolute top-1/2 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full ${
                reached ? 'bg-white' : 'border-[2.5px] border-white/75'
              }`}
              style={{
                left: `${(i / n) * 100}%`,
                background: reached ? undefined : 'rgb(var(--deep-a))',
                boxShadow: i === index ? '0 0 0 5px rgb(255 255 255 / 0.22)' : undefined,
              }}
            />
          );
        })}
      </div>
      <div className="relative mt-3 h-4 text-[11px] sm:text-[12.5px]">
        {LEVELS.map((l, i) => (
          <span
            key={l.name}
            className={`absolute whitespace-nowrap ${i <= index ? 'font-semibold text-white' : 'text-white/75'}`}
            style={{ left: `calc(9px + (100% - 18px) * ${i / n})`, transform: 'translateX(-50%)' }}
          >
            {l.name}
          </span>
        ))}
      </div>
      <p className="sr-only">
        Niveaux atteints :{' '}
        {LEVELS.slice(0, index + 1)
          .map((l) => l.name)
          .join(', ')}
        .
      </p>
    </section>
  );
}
