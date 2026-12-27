import { AllProvidersFailed } from '@/ai/router';
import { Link } from 'react-router-dom';

export function AIErrorPanel({ error }: { error: unknown }) {
  if (!error) return null;
  const failed = error instanceof AllProvidersFailed ? error : null;
  const none = failed && failed.attempts.length === 0;
  const limit = failed?.attempts.find((a) => /Limite du jour atteinte/.test(a.error));
  if (limit)
    return (
      <div className="rounded-2xl bg-accent-soft px-4 py-3 text-[14px]" role="alert">
        <div className="font-medium text-accent">Limite du jour atteinte</div>
        <p className="mt-1 text-muted">
          {/Limite du jour atteinte : ([^.]+)\./.exec(limit.error)?.[1] ??
            'Ton quota d’IA du jour est épuisé'}
          . C’est pour ton bien : prends le temps d’apprendre ces cartes, le compteur repart demain.
          Tu veux continuer tout de suite ?{' '}
          <Link className="text-accent underline" to="/parametres#ia">
            Ajoute ta propre clé IA
          </Link>{' '}
          : plus aucune limite.
        </p>
      </div>
    );
  return (
    <div className="rounded-2xl bg-danger/10 px-4 py-3 text-[14px]" role="alert">
      <div className="font-medium text-danger">
        {none ? 'L’IA est réservée aux comptes activés' : 'Aucune IA disponible pour le moment'}
      </div>
      {none ? (
        <p className="mt-1 text-muted">
          Active ton compte Rhetor pour utiliser l’IA de l’équipe, sans rien configurer. Tu peux
          aussi ajouter ta propre clé dans{' '}
          <Link className="text-accent underline" to="/parametres#ia">
            Paramètres › Fournisseurs IA
          </Link>
          .
        </p>
      ) : failed ? (
        <details className="mt-1 text-muted">
          <summary className="cursor-pointer text-[13px]">Détail</summary>
          <ul className="mt-1 space-y-1 text-[12px]">
            {failed.attempts.map((a, i) => (
              <li key={i}>
                <b>{a.provider}</b> — {a.error.slice(0, 160)}
              </li>
            ))}
          </ul>
        </details>
      ) : (
        <p className="mt-1 text-[13px] text-muted">
          {error instanceof Error ? error.message : String(error)}
        </p>
      )}
    </div>
  );
}
