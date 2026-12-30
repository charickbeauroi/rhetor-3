import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Loader2, Swords, Users } from 'lucide-react';
import { toast } from '@/app/toastStore';
import { useOnline } from '@/app/hooks';
import { contestApi, ContestError, THIS_APP, type ChallengeList } from '@/features/contest/contest';
import { plural } from '@/lib/text';
import { challengeQuestions } from './makeChallenge';
import { ChallengeShare } from './ChallengeShare';

/** Jouer › Défier un ami : créer un défi de 10 questions et retrouver ses défis récents. */
export function ChallengeCard() {
  const online = useOnline();
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [mine, setMine] = useState<ChallengeList | null>(null);

  useEffect(() => {
    if (!online) return;
    contestApi
      .challengeMine()
      .then(setMine)
      .catch(() => undefined);
  }, [online, code]);

  const create = async () => {
    setBusy(true);
    try {
      const questions = await challengeQuestions();
      if (questions.length < 5) {
        toast('Il faut au moins 5 cartes jouables pour créer un défi.', { tone: 'erreur' });
        return;
      }
      setCode((await contestApi.challengeCreate(questions)).code);
    } catch (e) {
      toast(e instanceof ContestError ? e.message : 'Création du défi impossible.', {
        tone: 'erreur',
      });
    } finally {
      setBusy(false);
    }
  };

  const recent = [
    ...(mine?.made ?? []).map((m) => ({
      code: m.code,
      app: m.app,
      label: `Ton défi · ${plural(m.players, 'joueur')}`,
    })),
    ...(mine?.played ?? []).map((p) => ({
      code: p.code,
      app: p.app,
      label: p.done ? `Défi reçu · ${p.correct} bonnes réponses` : 'Défi reçu · à terminer',
    })),
  ]
    .filter((r) => r.app === THIS_APP)
    .slice(0, 4);

  return (
    <div className="card-surface overflow-hidden">
      <button
        type="button"
        onClick={() => void create()}
        disabled={!online || busy}
        className="flex w-full items-center gap-4 p-5 text-left transition hover:bg-ink/[0.02] active:scale-[0.99] disabled:opacity-60"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          {busy ? <Loader2 size={22} className="animate-spin" /> : <Swords size={22} />}
        </span>
        <span className="flex-1">
          <span className="block text-[16px] font-semibold">Défier un ami</span>
          <span className="block text-[13.5px] text-muted">
            {online
              ? '10 questions à envoyer sur WhatsApp : qui fera le meilleur score ?'
              : 'Connecte-toi à Internet pour créer un défi.'}
          </span>
        </span>
        <ChevronRight size={18} className="text-muted" />
      </button>
      {recent.length > 0 && (
        <ul className="divide-y divide-line/70 border-t border-line/70">
          {recent.map((r) => (
            <li key={r.code}>
              <Link
                to={`/defi/${r.code}`}
                className="flex items-center gap-3 px-5 py-3 text-[14px] transition hover:bg-ink/[0.03]"
              >
                <Users size={16} className="text-muted" />
                <span className="flex-1">{r.label}</span>
                <span className="font-mono text-[12.5px] text-muted">{r.code}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ChallengeShare code={code} onClose={() => setCode(null)} />
    </div>
  );
}
