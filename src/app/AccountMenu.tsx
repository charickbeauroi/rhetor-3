import { AnimatePresence, motion } from 'framer-motion';
import { ChevronsUpDown, LogIn, LogOut, RefreshCw, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '@/components/Avatar';
import { confirmDialog } from '@/components/Confirm';
import { Sheet } from '@/components/Sheet';
import { formatRelative } from '@/lib/dates';
import { useAuth } from '@/sync/authStore';
import { resetSyncMeta, syncNow, useSyncStatus } from '@/sync/engine';
import { cloudEnabled } from '@/sync/cloud';
import { AIStatus } from './AIStatus';
import { useSettings } from './hooks';
import { toast } from './toastStore';

function useAccountInfo() {
  const s = useSettings();
  const account = useAuth((a) => a.account);
  const sync = useSyncStatus();
  const name = s.profile?.nickname || account?.givenName || account?.name || 'Moi';
  const photo = s.profile?.photo ?? account?.avatar;
  const syncLine = !account
    ? cloudEnabled
      ? 'Sans compte : données sur cet appareil'
      : 'Données sur cet appareil'
    : sync.status === 'syncing'
      ? 'Synchronisation…'
      : sync.status === 'offline'
        ? 'Hors ligne'
        : sync.status === 'error'
          ? 'Erreur de synchronisation'
          : sync.lastSyncAt
            ? `Synchronisé ${formatRelative(sync.lastSyncAt)}`
            : 'Synchronisation activée';
  const dot = !account
    ? 'bg-muted/60'
    : sync.status === 'error'
      ? 'bg-danger'
      : sync.status === 'offline'
        ? 'bg-amber-400'
        : 'bg-success';
  return { account, sync, name, photo, syncLine, dot };
}

async function askSignOut() {
  const ok = await confirmDialog({
    title: 'Se déconnecter ?',
    message:
      'Tes cartes restent sur cet appareil. La synchronisation s’arrête jusqu’à ta prochaine connexion.',
    confirmLabel: 'Se déconnecter',
  });
  if (!ok) return false;
  await useAuth.getState().signOut();
  resetSyncMeta();
  toast('Déconnecté');
  return true;
}

/** Contenu commun : identité, état de la synchronisation, actions. */
function AccountPanel({ onDone, withAI }: { onDone: () => void; withAI?: boolean }) {
  const { account, sync, name, photo, syncLine, dot } = useAccountInfo();
  const nav = useNavigate();
  const item =
    'flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-[14.5px] transition hover:bg-ink/[0.05] disabled:opacity-50';
  return (
    <div>
      <div className="flex items-center gap-3 px-1 pb-3">
        <Avatar photo={photo} name={name} size={46} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[16px] font-semibold">{name}</div>
          {account?.email && <div className="truncate text-[13px] text-muted">{account.email}</div>}
          <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
            <span>{syncLine}</span>
          </div>
        </div>
      </div>
      {withAI && (
        <div className="mb-2 flex items-center justify-between rounded-xl bg-ink/[0.03] px-3 py-2">
          <span className="text-[13px] text-muted">Intelligence artificielle</span>
          <AIStatus
            empty={
              <button
                className="text-[13px] font-medium text-accent"
                onClick={() => {
                  onDone();
                  nav('/parametres#ia');
                }}
              >
                Ajouter une clé
              </button>
            }
          />
        </div>
      )}
      <div className="space-y-0.5 border-t border-line/70 pt-2">
        <button
          className={item}
          onClick={() => {
            onDone();
            nav('/parametres#compte');
          }}
        >
          <UserRound size={18} className="text-muted" /> Mon compte
        </button>
        {account ? (
          <>
            <button className={item} disabled={sync.status === 'syncing'} onClick={() => syncNow()}>
              <RefreshCw
                size={18}
                className={`text-muted ${sync.status === 'syncing' ? 'animate-spin' : ''}`}
              />
              Synchroniser maintenant
            </button>
            <button
              className={`${item} text-danger`}
              onClick={async () => {
                onDone();
                await askSignOut();
              }}
            >
              <LogOut size={18} /> Se déconnecter
            </button>
          </>
        ) : (
          cloudEnabled && (
            <button
              className={`${item} font-medium text-accent`}
              onClick={() => {
                onDone();
                nav('/parametres#compte');
              }}
            >
              <LogIn size={18} /> Se connecter avec Google
            </button>
          )
        )}
      </div>
    </div>
  );
}

/** Ordinateur : bloc compte en bas de la barre latérale, menu qui s'ouvre vers le haut. */
export function SidebarAccount() {
  const { name, photo, syncLine, dot, account } = useAccountInfo();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="absolute bottom-[calc(100%+10px)] left-0 z-40 w-[300px] rounded-[24px] bg-elevated p-3"
            style={{
              boxShadow:
                '0 2px 6px rgb(0 0 0 / 0.04), 0 28px 60px -18px rgb(0 0 0 / 0.28), 0 0 40px 6px rgb(var(--elevated) / 0.5)',
            }}
            role="menu"
            aria-label="Compte"
          >
            <AccountPanel onDone={() => setOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition hover:bg-ink/[0.04]"
      >
        <Avatar photo={photo} name={name} size={36} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold">{name}</span>
          <span className="flex items-center gap-1.5 text-[11.5px] text-muted">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
            <span className="truncate">{account?.email ?? syncLine}</span>
          </span>
        </span>
        <ChevronsUpDown size={16} className="shrink-0 text-muted" />
      </button>
    </div>
  );
}

/** Téléphone : avatar dans l'en-tête, qui ouvre la feuille du compte (avec l'état de l'IA). */
export function HeaderAccount() {
  const { name, photo } = useAccountInfo();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-white/15"
        aria-label="Mon compte"
      >
        <span className="rounded-full ring-2 ring-white/70">
          <Avatar photo={photo} name={name} size={30} />
        </span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Compte">
        <AccountPanel onDone={() => setOpen(false)} withAI />
      </Sheet>
    </>
  );
}
