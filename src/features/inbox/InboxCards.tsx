import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, Mail } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { db } from '@/db/db';
import type { Card } from '@/db/types';
import { Card3D, CardBackDesign } from '@/components/Card3D';
import { CardStack, type SwipeDir } from '@/components/CardStack';
import { Logo } from '@/components/Logo';
import { InkNib } from '@/components/InkNib';
import { useOnline } from '@/app/hooks';
import { toast } from '@/app/toastStore';
import { haptic, tone } from '@/lib/haptics';
import { normalizeTerm } from '@/lib/normalize';
import { plural } from '@/lib/text';
import { SaveToggle } from '@/features/home/DailyCards';
import { INBOX_FOLDER, periodEnd, toggleInboxSave, useInbox, type InboxItem } from './inbox';

/** Termes déjà présents dans la collection (pour savoir quelles cartes reçues sont gardées). */
export function useCollectionTerms(): Set<string> | undefined {
  return useLiveQuery(
    async () => new Set((await db.cards.toArray()).map((c) => normalizeTerm(c.term))),
    [],
  );
}

/** Nombre de cartes reçues pas encore enregistrées (pastille de l'interrupteur). */
export function useInboxCount(): number {
  const items = useInbox((s) => s.items);
  const terms = useCollectionTerms();
  return items.filter((i) => !terms?.has(normalizeTerm(i.card.term))).length;
}

const day = (d: Date) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

export function InboxCards() {
  const online = useOnline();
  const { items, loading, refresh } = useInbox();
  const terms = useCollectionTerms();
  const [order, setOrder] = useState<string[] | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [exitDir, setExitDir] = useState<SwipeDir>('left');

  useEffect(() => {
    void refresh();
  }, [online, refresh]);

  const sig = items.map((i) => i.key).join('|');
  useEffect(() => setOrder(null), [sig]);

  const list = useMemo(() => {
    if (!order) return items;
    const byKey = new Map(items.map((i) => [i.key, i]));
    return order.map((k) => byKey.get(k)).filter((x): x is InboxItem => !!x);
  }, [items, order]);

  const next = (dir: SwipeDir = 'left') => {
    if (list.length < 2) return;
    setExitDir(dir);
    setFlipped(false);
    setOrder((o) => {
      const cur = o ?? items.map((i) => i.key);
      return [...cur.slice(1), cur[0]];
    });
    haptic(4);
  };

  const toggle = async (item: InboxItem) => {
    const r = await toggleInboxSave(item);
    if (r === 'saved') {
      haptic([6, 30, 6]);
      tone('ok');
      toast(
        `« ${item.card.term} » enregistrée${
          (item.card.kind as string) === 'piege' ? '' : ` dans « ${INBOX_FOLDER} »`
        }`,
        { tone: 'succes' },
      );
    } else if (r === 'removed') {
      haptic(4);
      toast(`« ${item.card.term} » retirée de ta collection`);
    } else toast('Cette carte est déjà dans ta collection.');
  };

  const end = periodEnd();

  if (!list.length)
    return (
      <Card3D
        card={WAIT_CARD as Card}
        className="mx-auto aspect-[3/4] w-full max-w-[340px]"
        label="Aucune carte reçue"
        front={
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            {loading ? (
              <InkNib className="h-14" />
            ) : (
              <Logo variant="mark" className="h-16" title="" />
            )}
            <p className="mt-5 text-[17px] font-semibold">
              {loading ? 'Recherche des nouvelles cartes…' : 'Pas encore de cartes'}
            </p>
            {!loading && (
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                {online
                  ? 'Les prochaines cartes de l’équipe Rhetor arrivent bientôt. Elles s’afficheront ici.'
                  : 'Hors ligne : connecte-toi pour recevoir les nouvelles cartes.'}
              </p>
            )}
          </div>
        }
        back={<CardBackDesign />}
      />
    );

  const top = list[0];
  const position = items.findIndex((i) => i.key === top.key) + 1;
  const saved = items.filter((i) => terms?.has(normalizeTerm(i.card.term))).length;

  return (
    <div className="flex flex-col items-center">
      <CardStack
        items={list}
        getKey={(i) => i.key}
        exitDir={exitDir}
        onSwipe={(_, dir) => next(dir)}
        render={(item, isTop) => (
          <div className="relative h-full w-full">
            <Card3D
              card={item.card}
              flipped={isTop && flipped}
              onFlip={setFlipped}
              interactive={isTop}
              cornerSpace
            />
            <SaveToggle
              saved={!!terms?.has(normalizeTerm(item.card.term))}
              term={item.card.term}
              onToggle={() => toggle(item)}
            />
          </div>
        )}
      />
      <div className="mt-6 grid w-full max-w-[340px] grid-cols-[1fr_auto] items-center gap-2 text-[13px] text-muted">
        <span className="tabular-nums" aria-live="polite">
          {position} / {items.length}
          {saved > 0 && (
            <span className="text-success"> · {plural(saved, 'enregistrée', 'enregistrées')}</span>
          )}
        </span>
        {list.length > 1 && (
          <button className="btn-ghost min-h-[36px] px-3 text-[13px]" onClick={() => next('left')}>
            Suivante <ChevronRight size={15} />
          </button>
        )}
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-center text-[12px] text-muted/80">
        <Mail size={12} /> {top.seriesTitle || 'Cartes de l’équipe'} · à enregistrer avant le{' '}
        {day(end)}
      </p>
    </div>
  );
}

const WAIT_CARD = { term: '', kind: 'mot', level: 'courant', definition: '' };
