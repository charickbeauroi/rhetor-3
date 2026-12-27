import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { KeyRound, Sparkles } from 'lucide-react';
import { db } from '@/db/db';
import { useOnline } from '@/app/hooks';
import { APP_ID } from '@/sync/app';
import { fetchQuota, type AIQuota } from '@/ai/serverAI';
import { usePremium } from './premium';

/** Pour se mettre à jour après chaque demande à l'IA. */
export const QUOTA_EVENT = 'rhetor-quota';

/** Quota du jour de l'IA de l'équipe : null s'il ne s'applique pas (gratuit, clé perso, hors ligne). */
export function useAIQuota(): AIQuota | null {
  const premium = usePremium();
  const online = useOnline();
  const own = useLiveQuery(() => db.providers.filter((p) => p.enabled).count(), []);
  const [q, setQ] = useState<AIQuota | null>(null);
  useEffect(() => {
    if (!premium || !online || own === undefined || own > 0) {
      setQ(null);
      return;
    }
    let alive = true;
    const load = () =>
      void fetchQuota()
        .then((r) => alive && setQ(r))
        .catch(() => undefined);
    load();
    window.addEventListener(QUOTA_EVENT, load);
    window.addEventListener('focus', load);
    return () => {
      alive = false;
      window.removeEventListener(QUOTA_EVENT, load);
      window.removeEventListener('focus', load);
    };
  }, [premium, online, own]);
  return q;
}

const LABELS: Record<keyof AIQuota['quota'], string> = {
  cards: 'Cartes créées par l’IA',
  oral: 'Corrections d’exercices oraux',
  useit: 'Corrections « Utilise-le »',
};

/** Paramètres › IA : le quota du jour, expliqué, avec la porte de sortie « ma propre clé ». */
export function QuotaPanel() {
  const q = useAIQuota();
  if (!q) return null;
  const keys = (Object.keys(LABELS) as (keyof AIQuota['quota'])[]).filter(
    (k) => k !== 'oral' || (APP_ID as string) === 'r3',
  );
  return (
    <div className="mb-5 rounded-2xl bg-accent-soft/60 p-4">
      <div className="flex items-center gap-2 text-[15px] font-semibold">
        <Sparkles size={17} className="text-accent" /> IA Rhetor · ton quota du jour
      </div>
      <div className="mt-3 space-y-2.5">
        {keys.map((k) => {
          const { used, limit } = q.quota[k];
          return (
            <div key={k}>
              <div className="flex justify-between text-[13.5px]">
                <span>{LABELS[k]}</span>
                <span className="tabular-nums text-muted">
                  {used} / {limit}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/10">
                <div
                  className={`h-full rounded-full ${used >= limit ? 'bg-danger' : 'bg-accent'}`}
                  style={{ width: `${Math.min(100, (used / limit) * 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[13px] text-muted">
        La limite est là pour toi : prends le temps d’apprendre vraiment les cartes que tu génères
        avant d’en demander d’autres. Demande-les par séries de 10, c’est plus efficace. Le compteur
        repart à zéro chaque jour.
      </p>
      <p className="mt-2 flex items-start gap-1.5 text-[13px] text-muted">
        <KeyRound size={14} className="mt-0.5 shrink-0" /> Tu veux aller plus loin ? Ajoute ta
        propre clé IA ci-dessous (gratuite chez plusieurs fournisseurs) : plus aucune limite.
      </p>
    </div>
  );
}

/** Compteur compact (pastille d'en-tête) : « 12/30 ». */
export function QuotaChip({ onColor = false }: { onColor?: boolean }) {
  const q = useAIQuota();
  if (!q) return null;
  const { used, limit } = q.quota.cards;
  return (
    <Link
      to="/parametres#ia"
      className={`tabular-nums ${used >= limit ? 'text-danger' : onColor ? 'text-white/70' : 'text-muted/80'}`}
      title="Cartes créées par l’IA aujourd’hui"
    >
      {used}/{limit}
    </Link>
  );
}
