import { Camera, Cloud, CloudOff, LogOut, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSettings } from '@/app/hooks';
import { updateSettings } from '@/db/repo';
import { Avatar } from '@/components/Avatar';
import { GoogleButton } from '@/components/GoogleButton';
import { confirmDialog } from '@/components/Confirm';
import { toast } from '@/app/toastStore';
import { resizeToDataUrl } from '@/lib/image';
import { formatRelative } from '@/lib/dates';
import { cloudEnabled } from '@/sync/cloud';
import { useAuth } from '@/sync/authStore';
import { resetSyncMeta, syncNow, useSyncStatus } from '@/sync/engine';

export function AccountSection() {
  const s = useSettings();
  const { account, signOut } = useAuth();
  const sync = useSyncStatus();
  const [nick, setNick] = useState(s.profile?.nickname ?? '');
  const [editingNick, setEditingNick] = useState(false);
  // Les réglages arrivent parfois après le premier rendu (ou d'un autre appareil) : on suit.
  useEffect(() => {
    if (!editingNick) setNick(s.profile?.nickname ?? '');
  }, [s.profile?.nickname, editingNick]);
  const fileRef = useRef<HTMLInputElement>(null);
  const profile = s.profile ?? { nickname: '' };

  const saveNick = () => {
    const n = nick.trim();
    if (n && n !== profile.nickname) updateSettings({ profile: { ...profile, nickname: n } });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <button
          type="button"
          className="group relative shrink-0 rounded-full"
          onClick={() => fileRef.current?.click()}
          aria-label="Changer de photo"
        >
          <Avatar photo={profile.photo} name={profile.nickname} size={64} />
          <span className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-accent text-accent-ink shadow-soft">
            <Camera size={14} />
          </span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              await updateSettings({ profile: { ...profile, photo: await resizeToDataUrl(f) } });
            } catch {
              toast('Image illisible.', { tone: 'erreur' });
            }
          }}
        />
        <div className="min-w-0 flex-1">
          <label className="label" htmlFor="nick">
            Surnom
          </label>
          <input
            id="nick"
            className="input"
            value={nick}
            maxLength={24}
            onChange={(e) => setNick(e.target.value)}
            onFocus={() => setEditingNick(true)}
            onBlur={() => {
              saveNick();
              setEditingNick(false);
            }}
            onKeyDown={(e) => e.key === 'Enter' && saveNick()}
          />
        </div>
      </div>
      {profile.photo && (
        <button
          className="btn-ghost -mt-2 min-h-[32px] px-2 text-[13px] text-muted"
          onClick={() => updateSettings({ profile: { ...profile, photo: undefined } })}
        >
          Retirer la photo
        </button>
      )}

      <div className="rounded-2xl bg-ink/[0.03] p-4">
        {!cloudEnabled ? (
          <p className="flex items-start gap-2 text-[14px] text-muted">
            <CloudOff size={17} className="mt-0.5 shrink-0" /> Compte en ligne non activé sur cette
            version : tes données restent sur cet appareil.
          </p>
        ) : account ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Cloud size={18} className="shrink-0 text-accent" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-medium">
                  {account.email ?? account.name}
                </div>
                <div className="text-[12px] text-muted">
                  {sync.status === 'syncing'
                    ? 'Synchronisation…'
                    : sync.status === 'offline'
                      ? 'Hors ligne : synchronisation au retour du réseau'
                      : sync.status === 'error'
                        ? `Erreur de synchronisation${sync.error ? ` : ${sync.error.slice(0, 80)}` : ''}`
                        : sync.lastSyncAt
                          ? `Synchronisé ${formatRelative(sync.lastSyncAt)}`
                          : 'Synchronisation automatique activée'}
                </div>
              </div>
              <button
                className="btn-icon"
                onClick={() => syncNow()}
                aria-label="Synchroniser maintenant"
                disabled={sync.status === 'syncing'}
              >
                <RefreshCw size={17} className={sync.status === 'syncing' ? 'animate-spin' : ''} />
              </button>
            </div>
            {!s.encryption && (
              <p className="text-[12.5px] text-muted">
                Active le code (Sécurité) pour retrouver aussi tes clés IA sur tes autres appareils.
              </p>
            )}
            <button
              className="btn-ghost min-h-[38px] px-3 text-[14px] text-muted"
              onClick={async () => {
                if (
                  !(await confirmDialog({
                    title: 'Se déconnecter ?',
                    message:
                      'Tes cartes restent sur cet appareil. La synchronisation s’arrête jusqu’à ta prochaine connexion.',
                    confirmLabel: 'Se déconnecter',
                  }))
                )
                  return;
                await signOut();
                resetSyncMeta();
                toast('Déconnecté');
              }}
            >
              <LogOut size={16} /> Se déconnecter
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-[14px] text-muted">
              Connecte-toi pour retrouver tes cartes sur ton téléphone et ton ordinateur.
            </p>
            <GoogleButton />
          </div>
        )}
      </div>
    </div>
  );
}
