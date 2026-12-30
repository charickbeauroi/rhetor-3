import { Copy, MessageCircle, Share2, Swords } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Sheet } from '@/components/Sheet';
import { toast } from '@/app/toastStore';
import { challengeUrl } from '@/features/contest/contest';
import { APP_NAME } from '@/sync/app';

/** Partager un défi : WhatsApp, copier le lien ou le partage du téléphone. */
export function ChallengeShare({ code, onClose }: { code: string | null; onClose: () => void }) {
  const url = code ? challengeUrl(code) : '';
  const text = `Je te défie sur ${APP_NAME} : 10 questions, qui fera le meilleur score ? ${url}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast('Lien copié.', { tone: 'succes' });
    } catch {
      toast('Copie impossible : sélectionne le lien à la main.');
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: `Défi ${APP_NAME}`, text, url });
    } catch {
      /* partage annulé */
    }
  };
  return (
    <Sheet open={!!code} onClose={onClose} title="Ton défi est prêt">
      <div className="flex flex-col items-center text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Swords size={26} />
        </span>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          Envoie ce lien à tes amis. Chacun joue les mêmes questions, avec 20 secondes par question.
          Le défi reste ouvert 30 jours.
        </p>
        <p className="mt-3 w-full select-all break-all rounded-2xl bg-ink/[0.04] px-4 py-3 font-mono text-[13.5px]">
          {url}
        </p>
      </div>
      <div className="mt-4 grid gap-2">
        <a
          className="btn-primary w-full"
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={18} /> Envoyer sur WhatsApp
        </a>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-soft" onClick={() => void copy()}>
            <Copy size={17} /> Copier le lien
          </button>
          {'share' in navigator ? (
            <button className="btn-soft" onClick={() => void share()}>
              <Share2 size={17} /> Partager
            </button>
          ) : (
            <Link className="btn-soft" to={`/defi/${code ?? ''}`} onClick={onClose}>
              Voir le défi
            </Link>
          )}
        </div>
        {'share' in navigator && (
          <Link className="btn-ghost w-full" to={`/defi/${code ?? ''}`} onClick={onClose}>
            Jouer mon défi
          </Link>
        )}
      </div>
    </Sheet>
  );
}
