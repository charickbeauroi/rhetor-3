import { useEffect, useState } from 'react';
import { Copy, Gift, Share2 } from 'lucide-react';
import { toast } from '@/app/toastStore';
import { useOnline } from '@/app/hooks';
import { contestApi, ContestError } from '@/features/contest/contest';
import { inviteLink } from './billing';

/** Paramètres › Parrainage : lien à partager, 1 mois offert pour les deux. */
export function ReferralSection() {
  const online = useOnline();
  const [data, setData] = useState<{ code: string; invited: number; rewarded: number } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!online) return;
    contestApi
      .referralMe()
      .then(setData)
      .catch((e: unknown) => setError(e instanceof ContestError ? e.message : 'Indisponible.'));
  }, [online]);

  const link = data ? inviteLink(data.code) : '';
  const text = `Je m’entraîne à mieux parler avec Rhetor. Inscris-toi avec mon lien : on gagne chacun 1 mois offert quand tu actives ton compte. ${link}`;
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Rhetor', text, url: link });
        return;
      } catch {
        /* partage annulé */
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Gift size={20} />
        </span>
        <p className="text-[14.5px] text-muted">
          Invite un ami : quand il active son compte, vous gagnez{' '}
          <b className="text-ink">1 mois offert chacun</b>.
        </p>
      </div>
      {!online ? (
        <p className="text-[13.5px] text-muted">Connexion nécessaire.</p>
      ) : error ? (
        <p className="text-[13.5px] text-muted">{error}</p>
      ) : !data ? (
        <p className="text-[13.5px] text-muted">Chargement…</p>
      ) : (
        <>
          <div className="flex items-center gap-2 rounded-2xl bg-ink/[0.04] px-4 py-3">
            <span className="text-[13px] text-muted">Ton code</span>
            <span className="flex-1 font-mono text-[17px] font-semibold tracking-[0.15em]">
              {data.code}
            </span>
            <button
              className="btn-icon"
              aria-label="Copier le lien"
              onClick={() =>
                void navigator.clipboard
                  ?.writeText(link)
                  .then(() => toast('Lien copié', { tone: 'succes' }))
              }
            >
              <Copy size={17} />
            </button>
          </div>
          <button className="btn-primary w-full" onClick={() => void share()}>
            <Share2 size={17} /> Partager mon lien
          </button>
          <p className="text-[13px] text-muted">
            {data.invited
              ? `${data.invited} ami${data.invited > 1 ? 's' : ''} inscrit${data.invited > 1 ? 's' : ''} avec ton lien · ${data.rewarded} mois gagné${data.rewarded > 1 ? 's' : ''}`
              : 'Personne encore : partage ton lien sur WhatsApp !'}
          </p>
        </>
      )}
    </div>
  );
}
