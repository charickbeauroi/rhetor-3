import { Sparkles, WifiOff } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { useOnline } from '@/app/hooks';
import { toast } from '@/app/toastStore';

/** Bouton d'action IA : grisé hors ligne, avec explication au toucher. */
export function AIButton({
  children,
  className = 'btn-primary',
  loading,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  const online = useOnline();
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
  return (
    <button type="button" className={className} disabled={loading || rest.disabled} {...rest}>
      {loading ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        <Sparkles size={17} />
      )}
      {children}
    </button>
  );
}
