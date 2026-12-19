import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSettings } from '@/app/hooks';
import { updateSettings } from '@/db/repo';
import type { ColorRole, FoldSection, Limits } from '@/db/types';
import { Toggle } from '@/components/Toggle';
import { ColorPicker } from '@/components/ColorPicker';
import { Highlighted } from '@/components/Card3D';
import { COLOR_ROLES, contrast, readVar } from '@/lib/color';
import { DEFAULT_LIMITS, LIMIT_RANGES } from '@/lib/limits';

function useDarkMode(mode: string): boolean {
  const [sys, setSys] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)');
    const h = () => setSys(m.matches);
    m.addEventListener('change', h);
    return () => m.removeEventListener('change', h);
  }, []);
  return mode === 'sombre' || (mode === 'auto' && sys);
}

/** Couleur de la palette pour un rôle (sans surcharge). */
function paletteDefault(role: ColorRole, dark: boolean): string {
  switch (role) {
    case 'term':
    case 'highlight':
      return readVar('--accent');
    case 'definition':
      return readVar('--ink');
    case 'meta':
      return readVar('--muted');
    case 'example':
      return dark ? '#C4C2CE' : '#484652';
  }
}

const SAMPLES: Record<ColorRole, React.ReactNode> = {
  term: <span className="term-font text-[24px] font-medium">Aménité</span>,
  definition: <span className="text-[16px]">Douceur gentille dans la façon d’être.</span>,
  example: <span className="text-[15px]">Elle accueillit ses invités avec aménité.</span>,
  highlight: <span className="text-[15px] font-medium">aménité</span>,
  meta: <span className="text-[13px] italic">nom féminin</span>,
};

/** Couleurs du texte des cartes : par défaut celles de la palette, modifiables par mode. */
export function TextColorsSection() {
  const s = useSettings();
  const dark = useDarkMode(s.themeMode);
  const modeKey = dark ? 'dark' : 'light';
  const overrides = s.colors[modeKey];
  const [vals, setVals] = useState<{
    eff: Record<ColorRole, string>;
    pal: Record<ColorRole, string>;
    surface: string;
  } | null>(null);
  const [editing, setEditing] = useState<ColorRole | null>(null);

  // Relit les couleurs effectives après application du thème (palette, mode, surcharges).
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const roles = COLOR_ROLES.map((r) => r.role);
      setVals({
        eff: Object.fromEntries(roles.map((r) => [r, readVar(`--c-${r}`).toUpperCase()])) as Record<
          ColorRole,
          string
        >,
        pal: Object.fromEntries(
          roles.map((r) => [r, paletteDefault(r, dark).toUpperCase()]),
        ) as Record<ColorRole, string>,
        surface: readVar('--surface'),
      });
    });
    return () => cancelAnimationFrame(id);
  }, [s.palette, s.themeMode, s.colors, dark]);

  const setColor = (role: ColorRole, hex: string | undefined) => {
    const next = { ...overrides };
    if (hex) next[role] = hex;
    else delete next[role];
    updateSettings({ colors: { ...s.colors, [modeKey]: next } });
  };
  const customized = Object.keys(overrides).length > 0;
  const current = (r: ColorRole) => (overrides[r] ?? vals?.eff[r] ?? '#888888').toUpperCase();
  const role = COLOR_ROLES.find((r) => r.role === editing);

  return (
    <div>
      <p className="mb-4 text-[14px] text-muted">
        Par défaut, les couleurs suivent la palette. Tes choix s’appliquent au mode{' '}
        <b className="text-ink">{dark ? 'sombre' : 'clair'}</b> ; passe à l’autre mode pour le
        régler séparément.
      </p>

      {/* Aperçu en direct */}
      <div className="mb-5 rounded-2xl bg-bg p-4">
        <div className="mx-auto max-w-[320px] rounded-[22px] bg-surface p-5 shadow-soft">
          <span className="term-font text-[22px] font-medium text-term">Aménité</span>
          <div className="text-[13px] italic text-meta">nom féminin</div>
          <p className="mt-3 text-[16px] leading-relaxed text-definition">
            Douceur gentille dans la façon d’être.
          </p>
          <p className="mt-3 border-t border-line/70 pt-3 text-[14px] leading-relaxed text-example">
            <Highlighted
              sentence="Elle accueillit ses invités avec une aménité désarmante."
              term="aménité"
            />
          </p>
        </div>
      </div>

      <ul className="space-y-2">
        {COLOR_ROLES.map(({ role: r, label, hint }) => {
          const value = current(r);
          const weak = vals ? contrast(value, vals.surface) < (r === 'meta' ? 3 : 4.5) : false;
          return (
            <li key={r}>
              <button
                type="button"
                onClick={() => setEditing(r)}
                className="flex min-h-[64px] w-full items-center gap-3 rounded-2xl bg-ink/[0.025] px-3 py-2 text-left transition hover:bg-ink/[0.05] active:scale-[0.99]"
              >
                <span
                  className="relative h-10 w-10 shrink-0 rounded-xl shadow-soft ring-1 ring-inset ring-black/10"
                  style={{ background: value }}
                >
                  {overrides[r] && (
                    <span
                      className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-surface bg-accent"
                      title="Personnalisée"
                    />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px]">{label}</span>
                  <span className="flex items-center gap-1 truncate text-[12px] text-muted">
                    {weak ? (
                      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300">
                        <AlertTriangle size={12} /> Peu lisible sur le fond
                      </span>
                    ) : (
                      <>
                        {hint} · {overrides[r] ? 'personnalisée' : 'palette'}
                      </>
                    )}
                  </span>
                </span>
                <span className="shrink-0 rounded-lg bg-ink/5 px-2 py-1 font-mono text-[12.5px] tracking-[0.06em] text-ink/80">
                  {value}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {customized && (
        <button
          className="btn-soft mt-3 w-full"
          onClick={() => updateSettings({ colors: { ...s.colors, [modeKey]: {} } })}
        >
          <RotateCcw size={16} /> Revenir aux couleurs de la palette
        </button>
      )}

      {role && vals && (
        <ColorPicker
          open
          title={role.label}
          value={current(role.role)}
          paletteValue={vals.pal[role.role]}
          surface={vals.surface}
          dark={dark}
          sample={SAMPLES[role.role]}
          minContrast={role.role === 'meta' ? 3 : 4.5}
          onChange={(hex) => setColor(role.role, hex)}
          onReset={() => setColor(role.role, undefined)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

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

/** Règles de longueur appliquées à l'IA et à la saisie. */
export function LimitsSection() {
  const s = useSettings();
  const l = s.limits;
  const set = (k: keyof Limits, v: number) => updateSettings({ limits: { ...l, [k]: v } });
  const isDefault = (Object.keys(DEFAULT_LIMITS) as (keyof Limits)[]).every(
    (k) => l[k] === DEFAULT_LIMITS[k],
  );
  return (
    <div>
      <p className="mb-4 text-[14px] text-muted">
        Des cartes courtes se mémorisent mieux. Ces plafonds s’imposent à l’IA (génération et
        complétion) et à la saisie manuelle. Les cartes déjà enregistrées ne sont pas modifiées.
      </p>
      <div className="space-y-5">
        {(Object.keys(LIMIT_RANGES) as (keyof Limits)[]).map((k) => {
          const r = LIMIT_RANGES[k];
          return (
            <div key={k}>
              <label className="label flex items-baseline justify-between" htmlFor={`lim-${k}`}>
                <span>
                  {r.label} <span className="font-normal text-muted/70">· {r.hint}</span>
                </span>
                <span className="font-semibold tabular-nums text-ink">
                  {l[k]} {r.unit}
                </span>
              </label>
              <input
                id={`lim-${k}`}
                type="range"
                min={r.min}
                max={r.max}
                step={r.step}
                value={l[k]}
                onChange={(e) => set(k, Number(e.target.value))}
                className="w-full accent-[rgb(var(--accent))]"
              />
            </div>
          );
        })}
      </div>
      {!isDefault && (
        <button
          className="btn-soft mt-5 w-full"
          onClick={() => updateSettings({ limits: DEFAULT_LIMITS })}
        >
          <RotateCcw size={16} /> Valeurs par défaut
        </button>
      )}
    </div>
  );
}
