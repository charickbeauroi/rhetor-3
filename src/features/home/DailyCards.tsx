import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import {
  Check,
  ChevronRight,
  Loader2,
  PenLine,
  RefreshCw,
  RotateCw,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { db } from '@/db/db';
import type { DailyItem } from '@/db/types';
import { Card3D, CardBackDesign } from '@/components/Card3D';
import { WaitBar } from '@/components/WaitBar';
import type { CardMenuTarget } from '@/features/cardmenu/store';
import { useFavoriteIds } from '@/features/cardmenu/useFavoriteIds';
import type { Card } from '@/db/types';
import { Logo } from '@/components/Logo';
import { CardStack, type SwipeDir } from '@/components/CardStack';
import { useOnline } from '@/app/hooks';
import { toast } from '@/app/toastStore';
import { haptic, tone } from '@/lib/haptics';
import { todayKey } from '@/lib/dates';
import { plural } from '@/lib/text';
import { usableProviders } from '@/ai/router';
import {
  DAILY_COUNT,
  EXTRA_PILES_PER_DAY,
  dailyErrorMessage,
  ensureDaily,
  extraPilesLeft,
  newDailyPile,
  rotateDaily,
  toggleDailySave,
} from './daily';
import { requirePremium } from '@/features/premium/premium';
import { usePremium } from '@/features/premium/premium';

/** Encadré d'échec : la roue s'est arrêtée, on peut relancer ou actualiser la page. */
function DailyError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="mt-4 w-full max-w-[340px] rounded-2xl border border-danger/25 bg-danger/[0.06] px-4 py-3"
    >
      <p className="text-[13.5px] font-medium text-danger">{message}</p>
      <div className="mt-2.5 flex gap-2">
        <button className="btn-soft min-h-[36px] flex-1 px-3 text-[13px]" onClick={onRetry}>
          <RotateCw size={14} /> Réessayer
        </button>
        <button
          className="btn-ghost min-h-[36px] flex-1 px-3 text-[13px]"
          onClick={() => window.location.reload()}
        >
          Actualiser la page
        </button>
      </div>
    </div>
  );
}

/** Petit rond ✓ : gris = pas retenue ; vert = enregistrée dans la collection. */
export function SaveToggle({
  saved,
  term,
  onToggle,
}: {
  saved: boolean;
  term: string;
  onToggle: () => void;
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.85 }}
      animate={{ scale: saved ? [1, 1.18, 1] : 1 }}
      transition={{ duration: 0.3 }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (!saved && !requirePremium('Enregistrer des cartes')) return;
        onToggle();
      }}
      onKeyDown={(e) => e.stopPropagation()}
      aria-pressed={saved}
      aria-label={
        saved
          ? `Retirer « ${term} » de ma collection`
          : `Enregistrer « ${term} » dans ma collection`
      }
      className={`absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-200 ${
        saved
          ? 'bg-success text-white shadow-soft'
          : 'bg-ink/[0.06] text-ink/25 ring-1 ring-inset ring-line hover:text-ink/40'
      }`}
    >
      <Check size={18} strokeWidth={2.6} />
    </motion.button>
  );
}

export function DailyCards() {
  const today = todayKey();
  const online = useOnline();
  const set = useLiveQuery(() => db.daily.get(today), [today]);
  const [loading, setLoading] = useState(true);
  /** Nouvelle pile en préparation (bouton « Nouvelles cartes »). */
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const providers = useLiveQuery(() => db.providers.toArray(), []);
  const premium = usePremium();
  const hasAI = premium || usableProviders(providers ?? [], Date.now()).length > 0;
  const [flipped, setFlipped] = useState(false);
  const [exitDir, setExitDir] = useState<SwipeDir>('left');
  // Ordre local (optimiste) pour une rotation instantanée.
  const [order, setOrder] = useState<string[] | null>(null);

  const prepare = (force = false) => {
    let alive = true;
    setLoading(true);
    setError(null);
    ensureDaily({ force })
      .then((r) => alive && setError(r.error ?? null))
      .catch((e: unknown) => alive && setError(dailyErrorMessage(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  };

  useEffect(() => prepare(), [online]);

  // Une nouvelle pile a les mêmes 10 places mais d'autres cartes : on suit leurs clés.
  const itemsSig = set?.items.map((i) => i.key).join('|');
  useEffect(() => {
    if (set) setOrder(set.order);
  }, [set?.date, set?.source, itemsSig]); // eslint-disable-line react-hooks/exhaustive-deps

  const left = extraPilesLeft(set);
  const canRefresh = online && hasAI && left > 0 && !busy && !loading;

  /** Bouton « Nouvelles cartes » : 10 phrases nouvelles qui remplacent la pile (45 s au plus). */
  const refresh = async () => {
    if (busy || loading) return;
    if (!online) return toast('Hors connexion — il faut Internet pour de nouvelles cartes.');
    if (!hasAI)
      return toast('Active ton compte pour recevoir de nouvelles cartes chaque jour.', {
        action: { label: 'Paramètres', run: () => navigate('/parametres#ia') },
      });
    if (left <= 0)
      return toast(
        `Limite atteinte : ${EXTRA_PILES_PER_DAY} nouvelles piles par jour. Reviens demain !`,
      );
    setBusy(true);
    setError(null);
    try {
      await newDailyPile();
      setOrder(null);
      setFlipped(false);
      haptic([6, 30, 6]);
      const rest = left - 1;
      toast(
        rest > 0
          ? `10 nouvelles cartes · encore ${plural(rest, 'pile', 'piles')} aujourd’hui`
          : '10 nouvelles cartes · c’était la dernière pile du jour',
        { tone: 'succes' },
      );
    } catch (e) {
      setError(dailyErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  /** « Réessayer » : relance ce qui a échoué (cartes du matin ou nouvelle pile). */
  const retry = () => {
    if (set?.source === 'collection' && !set.items.some((i) => i.savedId)) prepare(true);
    else void refresh();
  };

  const items = useMemo(() => {
    if (!set) return [];
    const byKey = new Map(set.items.map((i) => [i.key, i]));
    return (order ?? set.order).map((k) => byKey.get(k)).filter((x): x is DailyItem => !!x);
  }, [set, order]);

  const next = (dir: SwipeDir = 'left') => {
    if (!set || items.length < 2) return;
    setExitDir(dir);
    setFlipped(false);
    setOrder((o) => {
      const cur = o ?? set.order;
      return [...cur.slice(1), cur[0]];
    });
    haptic(4);
    void rotateDaily(set.date);
  };

  const toggle = async (item: DailyItem) => {
    if (!set) return;
    const r = await toggleDailySave(set.date, item.key);
    if (r === 'saved') {
      haptic([6, 30, 6]);
      tone('ok');
      toast(`« ${item.card.term} » ajoutée à ta collection`, { tone: 'succes' });
    } else if (r === 'removed') {
      haptic(4);
      toast(`« ${item.card.term} » retirée de ta collection`);
    } else if (r === 'duplicate') {
      toast('Cette phrase est déjà dans ta collection.');
    }
  };

  const favIds = useFavoriteIds();
  /** Bulle de l'appui long : une carte du jour non gardée s'enregistre si on la met en favori. */
  const menuFor = (item: DailyItem): CardMenuTarget => {
    const id = item.collectionId ?? item.savedId;
    return {
      card: { ...item.card, favorite: favIds.has(id ?? '') },
      savedId: id,
      save: async () => {
        if (!set) return undefined;
        const r = await toggleDailySave(set.date, item.key);
        if (r === 'duplicate') {
          toast('Cette phrase est déjà dans ta collection.');
          return undefined;
        }
        const fresh = await db.daily.get(set.date);
        return fresh?.items.find((i) => i.key === item.key)?.savedId;
      },
    };
  };

  const savedCount = set?.items.filter((i) => i.savedId).length ?? 0;
  const top = items[0];
  const position = top && set ? set.items.findIndex((i) => i.key === top.key) + 1 : 0;

  // Échec avant toute pile (rare) : pas de roue infinie, on propose de relancer.
  if (!set && !loading)
    return (
      <div className="flex flex-col items-center">
        <DailyError
          message={error ?? 'Tes cartes du jour n’ont pas pu être préparées.'}
          onRetry={() => prepare(true)}
        />
      </div>
    );

  // Préparation en cours (première ouverture du jour, 45 s au plus)
  if (!set || (loading && set.items.length === 0)) {
    return (
      <div className="flex flex-col items-center">
        <div
          className="relative mx-auto mt-8 aspect-[3/4] w-full max-w-[300px] sm:max-w-[340px]"
          aria-busy="true"
        >
          {[2, 1].map((i) => (
            <div
              key={i}
              className="card-surface absolute inset-0"
              style={{
                transform: `translateY(${-i * 30}px) scale(${1 - i * 0.05})`,
                transformOrigin: '50% 100%',
                opacity: 1 - i * 0.12,
              }}
            ></div>
          ))}
          <Card3D
            card={WAIT_CARD}
            className="absolute inset-0"
            label="Carte en préparation"
            front={
              <div className="flex h-full flex-col items-center justify-center gap-4 p-8">
                <div className="skeleton h-5 w-16" />
                <div className="skeleton h-10 w-3/4" />
              </div>
            }
            back={<CardBackDesign />}
          />
        </div>
        {online ? (
          <div className="mt-6 w-full max-w-[340px]">
            <WaitBar expected={40} label="L’IA choisit tes phrases du jour…" />
          </div>
        ) : (
          <p className="mt-6 text-[14px] text-muted">Préparation de tes cartes…</p>
        )}
      </div>
    );
  }

  if (set.items.length === 0) {
    return (
      <Card3D
        card={WAIT_CARD}
        className="mx-auto aspect-[3/4] w-full max-w-[340px]"
        label="Aucune carte du jour"
        front={
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <Logo variant="mark" className="h-16" title="" />
            <p className="mt-5 text-[17px] font-semibold">
              {online ? 'Tes cartes du jour t’attendent' : 'Pas encore de cartes'}
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              {online
                ? 'Active ton compte pour recevoir de nouvelles cartes chaque jour.'
                : 'Hors ligne : ajoute d’abord quelques cartes à ta collection.'}
            </p>
            <div className="mt-6 flex gap-2">
              <Link to="/ajouter" className="btn-soft min-h-[40px] px-4 text-[14px]">
                <PenLine size={16} /> Ajouter
              </Link>
              <Link
                to={online ? '/parametres#ia' : '/generer'}
                className="btn-primary min-h-[40px] px-4 text-[14px]"
              >
                <Sparkles size={16} /> {online ? 'Clé IA' : 'Générer'}
              </Link>
            </div>
          </div>
        }
        back={<CardBackDesign />}
      />
    );
  }

  return (
    <div className="flex flex-col items-center">
      <CardStack
        items={items}
        getKey={(i) => i.key}
        exitDir={exitDir}
        onSwipe={(_, dir) => next(dir)}
        render={(item, isTop) => (
          <div className="relative h-full w-full">
            <Card3D
              card={{ ...item.card, favorite: favIds.has(item.collectionId ?? item.savedId ?? '') }}
              flipped={isTop && flipped}
              onFlip={setFlipped}
              interactive={isTop}
              cornerSpace={!item.collectionId}
              menu={isTop ? menuFor(item) : undefined}
            />
            {!item.collectionId && (
              <SaveToggle
                saved={!!item.savedId}
                term={item.card.term}
                onToggle={() => toggle(item)}
              />
            )}
          </div>
        )}
      />
      <div className="mt-6 grid w-full max-w-[340px] grid-cols-[1fr_auto_1fr] items-center gap-2 text-[13px] text-muted">
        <span className="tabular-nums" aria-live="polite">
          {position} / {items.length}
          {savedCount > 0 && (
            <span className="text-success"> · {plural(savedCount, 'retenue', 'retenues')}</span>
          )}
        </span>
        <button
          type="button"
          onClick={() => void refresh()}
          aria-disabled={!canRefresh}
          aria-busy={busy}
          aria-label={
            busy
              ? 'Préparation de nouvelles cartes'
              : `Nouvelles cartes (encore ${left} sur ${EXTRA_PILES_PER_DAY} aujourd’hui)`
          }
          title={
            !online
              ? 'Hors connexion'
              : !hasAI
                ? 'Activer mon compte'
                : left <= 0
                  ? 'Limite du jour atteinte'
                  : `Encore ${left} sur ${EXTRA_PILES_PER_DAY} aujourd’hui`
          }
          className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition ${
            canRefresh
              ? 'bg-accent-soft text-accent hover:brightness-95 active:scale-95'
              : busy
                ? 'bg-accent-soft text-accent'
                : 'cursor-not-allowed bg-ink/[0.05] text-muted/60'
          }`}
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
          <span className="hidden min-[380px]:inline">
            {busy ? 'Préparation…' : 'Nouvelles cartes'}
          </span>
          <span className="min-[380px]:hidden">{busy ? '…' : 'Nouvelles'}</span>
        </button>
        <span className="flex justify-end">
          {items.length > 1 && (
            <button
              className="btn-ghost min-h-[36px] px-3 text-[13px]"
              onClick={() => next('left')}
            >
              Suivante <ChevronRight size={15} />
            </button>
          )}
        </span>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-center text-[12px] text-muted/80">
        {set.source === 'collection' ? (
          <>
            <WifiOff size={12} /> Tes propres cartes, au hasard
          </>
        ) : (
          <>Glisse pour passer · touche pour retourner · ✓ pour retenir</>
        )}
      </p>
      {busy && (
        <div className="mt-4 w-full max-w-[340px]">
          <WaitBar expected={35} label="Préparation de nouvelles cartes" />
        </div>
      )}
      {error && !busy && !loading && <DailyError message={error} onRetry={retry} />}
    </div>
  );
}

/** Carte fictive pour les états vide / en attente (seuls recto et dos décoratif s'affichent). */
const WAIT_CARD: Pick<Card, 'term' | 'kind' | 'level' | 'definition'> = {
  term: '',
  kind: 'formule',
  level: 'courant',
  definition: '',
};

export { DAILY_COUNT };
