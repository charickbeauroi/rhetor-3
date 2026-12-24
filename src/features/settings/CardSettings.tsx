import { useSettings } from '@/app/hooks';
import { updateSettings } from '@/db/repo';
import type { FoldSection } from '@/db/types';
import { Toggle } from '@/components/Toggle';

const SECTIONS: { key: FoldSection; label: string }[] = [
  { key: 'context', label: 'Contexte déplié' },
  { key: 'examples', label: 'Exemples dépliés' },
  { key: 'anecdote', label: 'Anecdote dépliée' },
  { key: 'synonyms', label: 'Variantes dépliées' },
];

/** Sections du verso dépliées par défaut (toutes pliées par défaut, pour un verso épuré). */
export function CardDisplaySection() {
  const s = useSettings();
  return (
    <div>
      <p className="mb-2 text-[14px] text-muted">
        Le verso affiche la phrase, sa source et son sens. Le reste se déplie d’un toucher. Choisis
        ce qui s’ouvre d’emblée :
      </p>
      <div className="divide-y divide-line">
        {SECTIONS.map(({ key, label }) => (
          <Toggle
            key={key}
            label={label}
            checked={s.openSections[key]}
            onChange={(v) => updateSettings({ openSections: { ...s.openSections, [key]: v } })}
          />
        ))}
      </div>
    </div>
  );
}
