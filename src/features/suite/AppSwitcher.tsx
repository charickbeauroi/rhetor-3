import { useState } from 'react';
import { Check, ExternalLink, LayoutGrid } from 'lucide-react';
import { Sheet } from '@/components/Sheet';
import { APP_ID } from '@/components/Logo';
import { SUITE, SuiteLogo } from './RhetorSuite';

/** Passer d'une app Rhetor à l'autre : le même compte ouvre les trois. */
export function AppSwitcher({ onColor = false }: { onColor?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          onColor
            ? 'btn-icon text-white/90 hover:bg-white/15 hover:text-white'
            : 'flex min-h-[36px] items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-muted transition hover:bg-ink/[0.05] hover:text-ink'
        }
        aria-label="Changer d’app Rhetor"
      >
        <LayoutGrid size={onColor ? 20 : 16} strokeWidth={1.8} />
        {!onColor && 'Autres apps'}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="La suite Rhetor">
        <p className="mb-4 text-[14px] leading-relaxed text-muted">
          Un seul compte pour les trois apps : connecte-toi avec le même compte Google et ton accès
          te suit.
        </p>
        <ul className="space-y-2">
          {SUITE.map((app) => {
            const here = app.id === APP_ID;
            const body = (
              <>
                <span className="min-w-0 flex-1">
                  <SuiteLogo app={app} className="h-7" />
                  <span className="mt-1 block text-[13.5px] text-muted">{app.purpose}</span>
                </span>
                {here ? (
                  <span className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-ink">
                    <Check size={16} /> Ici
                  </span>
                ) : (
                  <span
                    className="flex shrink-0 items-center gap-1 text-[13px] font-semibold"
                    style={{ color: app.color }}
                  >
                    Ouvrir <ExternalLink size={14} />
                  </span>
                )}
              </>
            );
            return (
              <li key={app.id}>
                {here || !app.url ? (
                  <div
                    className="flex items-center gap-3 rounded-2xl border-2 px-4 py-3"
                    style={{ borderColor: app.color }}
                  >
                    {body}
                  </div>
                ) : (
                  <a
                    href={app.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 transition hover:shadow-soft"
                  >
                    {body}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      </Sheet>
    </>
  );
}
