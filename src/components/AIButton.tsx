import { Sparkles, WifiOff } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { useOnline } from '@/app/hooks';
import { toast } from '@/app/toastStore';
import { useEta } from './WaitBar';

/**
 * Bouton d'action IA : grisé hors ligne, avec explication au toucher.
 * Pendant l'attente, une fine barre avance dans le bouton avec le temps restant estimé
 * (`expected` : durée habituelle en secondes ; `progress={false}` si la page a déjà sa barre).
 */
export function AIButton({
  children,
  className = 'btn-primary',
  loading,
  expected = 20,
  progress = true,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  expected?: number;
  progress?: boolean;
}) {
  const online = useOnline();
  const { pct, eta } = useEta(!!loading && progress, expected);
  if (!online) {
    return (
      <button
        type="button"
        className={`${className} !pointer-events-auto opacity-40`}
        aria-disabled="true"
        onClick={() => toast('Hors ligne : les fonctions IA reviendront avec la connexion.')}
      >
        <WifiOff size={17} /> {children}
      </button>
    );
  }
  const showBar = !!loading && progress;
  return (
    <button
      type="button"
      className={`${className} ${showBar ? 'relative overflow-hidden' : ''}`}
      disabled={loading || rest.disabled}
      {...rest}
    >
      {loading ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        <Sparkles size={17} />
      )}
      {children}
      {showBar && (
        <>
          <span className="text-[12px] font-normal opacity-80" aria-live="polite">
            · {pct} %
          </span>
          <span className="sr-only">{eta}</span>
          <span
            className="absolute bottom-0 left-0 h-[3px] bg-current opacity-60 transition-[width] duration-300"
            style={{ width: `${pct}%` }}
            aria-hidden
          />
        </>
      )}
    </button>
  );
}
