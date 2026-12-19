import { useState } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { APP_ID, NIB, WORD } from '@/components/Logo';

/**
 * La suite Rhetor : les applications sœurs, chacune avec son logo (sans slogan), sa phrase,
 * une description dépliable et un lien. Le même fichier sert dans chaque Rhetor ; seule la
 * constante APP_ID (dans Logo.tsx) dit laquelle est « ici ».
 */
export interface SuiteApp {
  id: 'I' | 'II' | 'III';
  name: string;
  purpose: string;
  description: string;
  color: string;
  /** Adresse du site ; null tant que l'app n'est pas en ligne. */
  url: string | null;
}

export const SUITE: SuiteApp[] = [
  {
    id: 'I',
    name: 'Rhetor I',
    purpose: 'Apprendre de nouveaux mots',
    description:
      'Des cartes pour découvrir et retenir des mots et des expressions que tu ne connais pas encore : le sens, des exemples, des révisions espacées et des jeux.',
    color: '#4f4b9a',
    url: 'https://rhetor-1.pages.dev',
  },
  {
    id: 'II',
    name: 'Rhetor II',
    purpose: 'Dire avec élégance les mots du quotidien',
    description:
      'Pour chaque mot familier, argotique ou vulgaire : des mots élégants et des expressions soignées à dire à la place, avec des jeux pour en prendre l’habitude.',
    color: '#2b7a60',
    url: 'https://rhetor-2.pages.dev',
  },
  {
    id: 'III',
    name: 'Rhetor III',
    purpose: 'Bien commencer, enchaîner et conclure',
    description:
      'Citations, connecteurs et anecdotes célèbres pour réussir un discours : ce qu’ils veulent dire, quand les utiliser et un exemple à chaque fois.',
    color: '#ad4569',
    url: 'https://rhetor-3.pages.dev',
  },
];

/** Logo d'une app de la suite, sans slogan : plume et chiffre à sa couleur, mot en encre. */
export function SuiteLogo({ app, className = 'h-7' }: { app: SuiteApp; className?: string }) {
  return (
    <svg
      viewBox="52 51 288 88"
      className={`${className} text-ink`}
      role="img"
      aria-label={app.name}
    >
      <path d={NIB} fill={app.color} />
      <g fill="currentColor">
        {WORD.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <text
        x="304.5"
        y="96"
        fontFamily="Fraunces, 'Playfair Display', Georgia, serif"
        fontSize="22"
        fontWeight="600"
        fill={app.color}
      >
        {app.id}
      </text>
    </svg>
  );
}

function SuiteRow({ app }: { app: SuiteApp }) {
  const [open, setOpen] = useState(false);
  const here = app.id === APP_ID;
  return (
    <li className="rounded-2xl border border-line bg-surface">
      <button
        type="button"
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <SuiteLogo app={app} className="h-7 shrink-0" />
        <span className="min-w-0 flex-1 text-[14px] font-medium leading-snug text-ink">
          {app.purpose}
        </span>
        <ChevronDown
          size={18}
          className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div className="px-4 pb-4 text-[14px] leading-relaxed text-muted">
          <p>{app.description}</p>
          <p className="mt-2 font-medium">
            {here ? (
              <span className="text-ink">Tu es ici.</span>
            ) : app.url ? (
              <a
                href={app.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 underline-offset-2 hover:underline"
                style={{ color: app.color }}
              >
                Ouvrir {app.name} <ExternalLink size={14} />
              </a>
            ) : (
              <span>Bientôt disponible.</span>
            )}
          </p>
        </div>
      )}
    </li>
  );
}

/** Liste complète de la suite (Guide, Paramètres). */
export function RhetorSuite() {
  return (
    <div>
      <p className="mb-3 text-[14px] leading-relaxed text-muted">
        La suite Rhetor réunit {SUITE.length} applications, chacune pour un usage. Touche une ligne
        pour en savoir plus.
      </p>
      <ul className="space-y-2">
        {SUITE.map((a) => (
          <SuiteRow key={a.id} app={a} />
        ))}
      </ul>
    </div>
  );
}

/** Petit rappel discret sur l'accueil : les autres applications de la suite. */
export function SuiteShoutout() {
  const others = SUITE.filter((a) => a.id !== APP_ID);
  return (
    <Link
      to="/parametres#suite"
      className="card-surface flex items-center gap-4 p-4 transition hover:shadow-soft"
      aria-label="Découvrir la suite Rhetor"
    >
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-medium text-muted">La suite Rhetor</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
          {others.map((a) => (
            <SuiteLogo key={a.id} app={a} className="h-5" />
          ))}
        </div>
      </div>
      <span className="shrink-0 text-[14px] font-medium text-accent">Découvrir</span>
    </Link>
  );
}
