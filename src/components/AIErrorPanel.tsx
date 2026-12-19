import { AllProvidersFailed } from '@/ai/router';
import { Link } from 'react-router-dom';

export function AIErrorPanel({ error }: { error: unknown }) {
  if (!error) return null;
  const failed = error instanceof AllProvidersFailed ? error : null;
  const none = failed && failed.attempts.length === 0;
  return (
    <div className="rounded-2xl bg-danger/10 px-4 py-3 text-[14px]" role="alert">
      <div className="font-medium text-danger">
        {none
          ? 'Ajoute ta propre clé IA pour utiliser cette fonction'
          : 'Aucune IA disponible pour le moment'}
      </div>
      {none ? (
        <p className="mt-1 text-muted">
          Rhetor III utilise tes propres clés (gratuites chez plusieurs fournisseurs). Ajoute-en une
          dans{' '}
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
