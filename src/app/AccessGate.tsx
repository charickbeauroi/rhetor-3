import { Loader2, LogOut, MessageCircle, RefreshCw, WifiOff } from 'lucide-react';
import { Logo, PURPOSE } from '@/components/Logo';
import { InkNib } from '@/components/InkNib';
import { GoogleButton } from '@/components/GoogleButton';
import { useOnline } from './hooks';
import { APP_NAME, WHATSAPP } from '@/sync/app';
import { cloudEnabled } from '@/sync/cloud';
import { googleSignInEnabled } from '@/sync/googleSignIn';
import { useAuth } from '@/sync/authStore';
import { useAccess } from '@/sync/access';

/**
 * Vrai quand l'app peut s'ouvrir : compte connecté et accès connu.
 * Un compte non activé entre en version gratuite (cartes par défaut, options verrouillées).
 */
export function useAccessAllowed(): boolean {
  const account = useAuth((s) => s.account);
  const status = useAccess((s) => s.status);
  if (!cloudEnabled) return true;
  return !!account && status !== 'unknown';
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col bg-bg">
      <div className="header-glass pt-safe rounded-b-[28px] px-6 pb-8 text-white">
        <div className="mx-auto flex max-w-md flex-col items-center pt-8">
          <Logo variant="stacked" tone="white" tagline className="h-40" draw shine />
          <p className="mt-3 text-center text-[15px] font-medium text-white/90">{PURPOSE}</p>
        </div>
      </div>
      <main className="pb-safe mx-auto w-full max-w-md flex-1 px-6 pt-8 text-center">
        {children}
      </main>
    </div>
  );
}

/** Écran d'entrée : connexion obligatoire, puis accès activé par l'équipe Rhetor. */
export function AccessGate() {
  const online = useOnline();
  const ready = useAuth((s) => s.ready);
  const account = useAuth((s) => s.account);
  const signOut = useAuth((s) => s.signOut);
  const { status, checking, check } = useAccess();

  if (!ready)
    return (
      <Shell>
        <InkNib className="mx-auto h-12" />
      </Shell>
    );

  if (!account)
    return (
      <Shell>
        <h1 className="section-title">Bienvenue</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-muted">
          Connecte-toi avec ton compte Google pour utiliser {APP_NAME}. Un seul compte Rhetor ouvre
          les trois apps : Rhetor I, Rhetor II et Rhetor III.
        </p>
        <div className="mt-8">
          {!online ? (
            <p className="flex items-center justify-center gap-2 rounded-2xl bg-ink/[0.03] p-4 text-[14px] text-muted">
              <WifiOff size={16} /> Connecte-toi à Internet pour la première connexion.
            </p>
          ) : googleSignInEnabled ? (
            <GoogleButton />
          ) : (
            <p className="rounded-2xl bg-ink/[0.03] p-4 text-[14px] text-muted">
              La connexion n’est pas disponible sur cette version.
            </p>
          )}
        </div>
        <p className="mt-6 text-[13px] leading-relaxed text-muted">
          {APP_NAME} ne voit que ton nom, ton adresse e-mail et ta photo.
        </p>
      </Shell>
    );

  if (status === 'unknown')
    return (
      <Shell>
        {online ? (
          <p className="flex items-center justify-center gap-2 text-[15px] text-muted">
            <Loader2 size={18} className="animate-spin" /> Vérification de ton accès…
          </p>
        ) : (
          <>
            <p className="flex items-center justify-center gap-2 text-[15px] text-muted">
              <WifiOff size={16} /> Connecte-toi à Internet pour vérifier ton accès.
            </p>
            <button className="btn-soft mx-auto mt-5" onClick={() => void check()}>
              <RefreshCw size={16} /> Réessayer
            </button>
          </>
        )}
      </Shell>
    );

  const message = `Bonjour, je souhaite activer mon accès Rhetor. Mon compte : ${account.email ?? account.name ?? ''}`;
  return (
    <Shell>
      <h1 className="section-title">Accès en attente</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-muted">
        Ton compte <b className="text-ink">{account.email}</b> est bien créé. Il reste à activer ton
        accès : contacte l’équipe Rhetor. Un seul accès ouvre les trois apps.
      </p>
      <div className="mt-8 space-y-3">
        {WHATSAPP && (
          <a
            className="btn-primary w-full"
            href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={18} /> Écrire sur WhatsApp
          </a>
        )}
        <button className="btn-soft w-full" disabled={checking} onClick={() => void check()}>
          {checking ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} J’ai
          été activé, vérifier
        </button>
        <button className="btn-ghost w-full text-[14px] text-muted" onClick={() => void signOut()}>
          <LogOut size={15} /> Changer de compte
        </button>
      </div>
    </Shell>
  );
}
