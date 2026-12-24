import { useEffect, useRef, useState } from 'react';
import { useBlocker, useSearchParams } from 'react-router-dom';
import { Check, RefreshCw, Sparkles, X, Star } from 'lucide-react';
import { motion } from 'framer-motion';
import type { CardKind, Level } from '@/db/types';
import type { AICard } from '@/ai/schemas';
import { askedFor, generateCards } from '@/ai/services';
import { newCard } from '@/db/defaults';
import { saveCard, updateSettings } from '@/db/repo';
import { useSettings } from '@/app/hooks';
import { Card3D, CardBackDesign } from '@/components/Card3D';
import { ProgressBar, useAIProgress } from '@/components/AIProgress';
import { CardStack, type SwipeDir } from '@/components/CardStack';
import { AIButton } from '@/components/AIButton';
import { AIErrorPanel } from '@/components/AIErrorPanel';
import { confirmDialog } from '@/components/Confirm';
import { toast } from '@/app/toastStore';
import { KIND_CHOICE_LABEL, LEVEL_LABEL, LEVELS, plural } from '@/lib/text';
import { haptic, tone } from '@/lib/haptics';
import { uid } from '@/lib/id';
import { AddHeader } from '@/features/add/AddTabs';
import { ListImport } from '@/features/import/ImportPage';

type Gen = AICard & { tmp: string };

const EXAMPLES = [
  'Des citations pour ouvrir un discours de mariage',
  'Des connecteurs pour enchaîner deux idées',
  'Contredire quelqu’un avec tact',
  'Des citations sur le courage, pour conclure',
];

const PLACEHOLDER = {
  kind: 'formule' as const,
  level: 'courant' as const,
  term: '',
  definition: '',
  examples: [],
};

const LEVEL_ADJ: Record<Level, [string, string]> = {
  courant: ['courant', 'courants'],
  soutenu: ['soutenu', 'soutenus'],
  solennel: ['solennel', 'solennels'],
  litteraire: ['littéraire', 'littéraires'],
};

/** « Recherche de 10 citations soutenues · mariage » : exactement ce qui est demandé. */
function summary(kind: KindChoice, levels: Level[], count: number, request: string) {
  if (kind === 'technique') {
    const r = request.trim();
    return `Recherche de ${count} technique${count > 1 ? 's' : ''} de prise de parole${r ? ` · « ${r.length > 48 ? `${r.slice(0, 46)}…` : r} »` : ''}`;
  }
  const noun =
    kind === 'formule'
      ? 'formules'
      : kind === 'citation'
        ? 'citations'
        : 'citations, formules et techniques';
  const pl = count > 1;
  const fem = kind !== 'melange';
  const adj = levels
    .map((l) => {
      const a = LEVEL_ADJ[l][pl ? 1 : 0];
      return fem && l === 'soutenu'
        ? pl
          ? 'soutenues'
          : 'soutenue'
        : fem && l === 'courant'
          ? pl
            ? 'courantes'
            : 'courante'
          : fem && l === 'solennel'
            ? pl
              ? 'solennelles'
              : 'solennelle'
            : a;
    })
    .join(' ou ');
  const r = request.trim();
  const short = r.length > 48 ? `${r.slice(0, 46)}…` : r;
  return `Recherche de ${count} ${pl ? noun : noun.replace(/s\b/g, '')} ${adj}${short ? ` · « ${short} »` : ''}`;
}
type KindChoice = CardKind | 'melange';

function RandomGenerate() {
  const settings = useSettings();
  const [kind, setKind] = useState<KindChoice>(settings.genDefaults.kind);
  const [levels, setLevels] = useState<Level[]>(settings.genDefaults.levels);
  const [request, setRequest] = useState('');
  const [interpretation, setInterpretation] = useState<string>();
  const [tag, setTag] = useState<string>();
  const [waitFlipped, setWaitFlipped] = useState(false);
  const progress = useAIProgress();
  const [count, setCount] = useState(settings.genDefaults.count);
  const [items, setItems] = useState<Gen[]>([]);
  const [seen, setSeen] = useState<string[]>([]);
  const [saved, setSaved] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [flipped, setFlipped] = useState(false);
  const [exitDir, setExitDir] = useState<SwipeDir>('right');
  const resultsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setKind(settings.genDefaults.kind);
    setLevels(settings.genDefaults.levels);
    setCount(settings.genDefaults.count);
  }, [settings.genDefaults.kind, settings.genDefaults.levels, settings.genDefaults.count]);

  // Les cartes non enregistrées disparaissent à la fermeture : on demande confirmation.
  // Changer de sous-onglet (même page) ne fait rien perdre : seul un vrai départ est bloqué.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      items.length > 0 && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    confirmDialog({
      title: 'Quitter sans enregistrer ?',
      message:
        `${plural(items.length, 'carte générée non enregistrée', 'cartes générées non enregistrées')} sera perdue.`.replace(
          'sera',
          items.length > 1 ? 'seront' : 'sera',
        ),
      confirmLabel: 'Quitter',
      danger: true,
    }).then((ok) => (ok ? blocker.proceed() : blocker.reset()));
  }, [blocker, items.length]);
  useEffect(() => {
    if (!items.length) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [items.length]);

  const run = async () => {
    if (!levels.length) return toast('Choisis au moins un niveau.');
    setLoading(true);
    setError(null);
    setWaitFlipped(false);
    // Téléphone : on montre tout de suite la carte d'attente et la progression.
    if (window.innerWidth < 1024)
      setTimeout(
        () => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        80,
      );
    const req = request.trim();
    progress.start(askedFor(count));
    try {
      const kinds: CardKind[] = kind === 'melange' ? ['formule', 'citation', 'technique'] : [kind];
      const out = await generateCards(
        { kinds, levels, request: req, count },
        seen,
        progress.onText,
      );
      const res = out.cards;
      if (!res.length) toast('Aucune nouveauté cette fois-ci : essaie une autre demande.');
      setInterpretation(req ? out.interpretation : undefined);
      setTag(req ? out.tag : undefined);
      setItems(res.map((c) => ({ ...c, tmp: uid() })));
      setSeen((s) => [...s, ...res.map((c) => c.term)]);
      if (req) {
        const recent = [req, ...(settings.recentRequests ?? []).filter((r) => r !== req)].slice(
          0,
          5,
        );
        updateSettings({ recentRequests: recent });
      }
      setFlipped(false);
      if (res.length && window.innerWidth < 1024)
        setTimeout(
          () => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
          80,
        );
      updateSettings({ genDefaults: { kind, levels, count } });
    } catch (e) {
      setError(e);
    } finally {
      progress.finish();
      setLoading(false);
    }
  };

  const decide = async (item: Gen, dir: SwipeDir) => {
    setExitDir(dir);
    setFlipped(false);
    setItems((xs) => xs.filter((x) => x.tmp !== item.tmp));
    if (dir === 'right') {
      const { tmp: _tmp, ...data } = item;
      void _tmp;
      await saveCard(newCard({ ...data, source: 'ia-aleatoire', tags: tag ? [tag] : [] }), true);
      setSaved((n) => n + 1);
      haptic([6, 30, 6]);
      tone('ok');
    } else haptic(4);
  };

  const saveAll = async () => {
    for (const it of items) {
      const { tmp: _tmp, ...data } = it;
      void _tmp;
      await saveCard(newCard({ ...data, source: 'ia-aleatoire', tags: tag ? [tag] : [] }), true);
    }
    setSaved((n) => n + items.length);
    toast(`${plural(items.length, 'carte enregistrée', 'cartes enregistrées')}`, {
      tone: 'succes',
    });
    setItems([]);
  };

  const top = items[0];

  return (
    <div>
      <div className="grid gap-8 lg:grid-cols-[340px_1fr]">
        <section className="card-surface h-fit space-y-5 p-5" aria-label="Options de génération">
          <div>
            <span className="label">Type</span>
            <div className="flex flex-wrap gap-2">
              {(['formule', 'citation', 'technique', 'melange'] as KindChoice[]).map((k) => (
                <button
                  key={k}
                  className="chip"
                  aria-pressed={kind === k}
                  onClick={() => setKind(k)}
                >
                  {KIND_CHOICE_LABEL[k]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Niveau</span>
            <div className="flex flex-wrap gap-2">
              {LEVELS.map((l) => (
                <button
                  key={l}
                  className="chip"
                  aria-pressed={levels.includes(l)}
                  onClick={() =>
                    setLevels((ls) => (ls.includes(l) ? ls.filter((x) => x !== l) : [...ls, l]))
                  }
                >
                  {LEVEL_LABEL[l]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label flex justify-between" htmlFor="request">
              Ta demande (facultatif)
              <span className="font-normal tabular-nums">{300 - request.length}</span>
            </label>
            <textarea
              id="request"
              className="input min-h-[88px] resize-y py-3 leading-relaxed"
              maxLength={300}
              value={request}
              onChange={(e) => setRequest(e.target.value)}
              placeholder="Un sujet, une situation, ou « différentes façons de dire… »"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(settings.recentRequests?.length ? settings.recentRequests : EXAMPLES).map((r) => (
                <button
                  key={r}
                  type="button"
                  className="max-w-full truncate rounded-full bg-ink/[0.05] px-3 py-1.5 text-left text-[12.5px] text-muted transition hover:bg-accent-soft hover:text-accent"
                  onClick={() => setRequest(r)}
                  title={r}
                >
                  {r}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11.5px] text-muted/80">
              {settings.recentRequests?.length ? 'Tes dernières demandes' : 'Exemples à toucher'}
            </p>
          </div>
          <div>
            <label className="label flex justify-between" htmlFor="count">
              Nombre de cartes <span className="font-semibold text-ink">{count}</span>
            </label>
            <input
              id="count"
              type="range"
              min={1}
              max={10}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-full accent-[rgb(var(--accent))]"
            />
          </div>
          <AIButton className="btn-primary w-full" onClick={run} loading={loading} progress={false}>
            {items.length ? 'Régénérer' : 'Générer'}
          </AIButton>
          <AIErrorPanel error={error} />
        </section>

        <section
          ref={resultsRef}
          aria-label="Cartes générées"
          className="flex scroll-mt-16 flex-col items-center"
        >
          {loading ? (
            <div className="w-full max-w-[340px]">
              <div className="relative mx-auto aspect-[3/4] w-full">
                {[2, 1].map((i) => (
                  <div
                    key={i}
                    className="card-surface absolute inset-0"
                    style={{
                      transform: `translateY(${-i * 16}px) scale(${1 - i * 0.05})`,
                      opacity: 1 - i * 0.25,
                    }}
                  />
                ))}
                <Card3D
                  card={PLACEHOLDER}
                  flipped={waitFlipped}
                  onFlip={setWaitFlipped}
                  className="absolute inset-0"
                  label="Carte en préparation"
                  front={
                    <div className="flex h-full flex-col items-center justify-center gap-4 p-7">
                      <div className="skeleton h-4 w-20" />
                      <div className="skeleton h-10 w-3/4" />
                      <div className="skeleton h-4 w-1/3" />
                    </div>
                  }
                  back={<CardBackDesign />}
                />
              </div>
              <div className="mt-8">
                <ProgressBar
                  pct={progress.pct}
                  label={summary(kind, levels, count, request)}
                  detail={`${progress.step}${progress.done ? ` · ${Math.min(progress.done, count)} sur ${count}` : ''}`}
                />
              </div>
            </div>
          ) : top ? (
            <>
              {interpretation && (
                <div className="mb-2 max-w-[340px] text-center text-[14px] font-medium text-accent">
                  {interpretation}
                </div>
              )}
              <div className="mb-4 text-[13px] text-muted" aria-live="polite">
                {plural(items.length, 'carte restante', 'cartes restantes')} ·{' '}
                {plural(saved, 'enregistrée', 'enregistrées')}
                {tag ? ` · étiquette « ${tag} »` : ''}
              </div>
              <CardStack
                items={items}
                getKey={(i) => i.tmp}
                exitDir={exitDir}
                onSwipe={decide}
                hintLeft="Ignorer"
                hintRight="Enregistrer"
                render={(item, isTop) => (
                  <Card3D
                    card={item}
                    flipped={isTop && flipped}
                    onFlip={setFlipped}
                    interactive={isTop}
                    menu={
                      isTop
                        ? {
                            card: item,
                            // Favori sur une carte proposée : elle est enregistrée et quitte la pile.
                            save: async (favorite) => {
                              const { tmp: _tmp, ...data } = item;
                              void _tmp;
                              const c = newCard({
                                ...data,
                                favorite,
                                source: 'ia-aleatoire',
                                tags: tag ? [tag] : [],
                              });
                              await saveCard(c, true);
                              setExitDir('right');
                              setFlipped(false);
                              setItems((xs) => xs.filter((x) => x.tmp !== item.tmp));
                              setSaved((n) => n + 1);
                              return c.id;
                            },
                          }
                        : undefined
                    }
                  />
                )}
              />
              <div className="mt-8 flex items-center gap-5">
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-surface text-muted shadow-soft"
                  onClick={() => decide(top, 'left')}
                  aria-label="Ignorer"
                >
                  <X size={24} />
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-accent-ink shadow-float"
                  onClick={() => decide(top, 'right')}
                  aria-label="Enregistrer"
                >
                  <Check size={28} />
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-surface text-muted shadow-soft"
                  onClick={saveAll}
                  aria-label="Tout enregistrer"
                  title="Tout enregistrer"
                >
                  <Star size={22} />
                </motion.button>
              </div>
              <p className="mt-3 text-[12px] text-muted">
                Glisse à droite pour enregistrer, à gauche pour ignorer.
              </p>
            </>
          ) : (
            <div className="flex flex-col items-center py-16 text-center">
              <div className="relative mb-6 h-24 w-20">
                <div className="absolute inset-0 rotate-[-8deg] rounded-2xl bg-accent-soft" />
                <div className="absolute inset-0 rotate-[6deg] rounded-2xl bg-surface shadow-soft" />
                <Sparkles
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-accent"
                  size={26}
                />
              </div>
              <p className="max-w-xs text-[15px] text-muted">
                {saved > 0
                  ? `${plural(saved, 'carte enregistrée', 'cartes enregistrées')}. Envie d’autres découvertes ?`
                  : 'Choisis tes options, puis lance la génération.'}
              </p>
              {saved > 0 && (
                <button className="btn-soft mt-5" onClick={run}>
                  <RefreshCw size={17} /> Générer d’autres
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/** Onglet Générer : « Au hasard » (l'IA choisit) ou « Ma liste » (tes phrases, l'IA prépare). */
export function GeneratePage() {
  const [params, setParams] = useSearchParams();
  const mode = params.get('mode') === 'liste' ? 'liste' : 'hasard';
  return (
    <div>
      <AddHeader>
        {mode === 'liste'
          ? 'Écris tes citations ou formules, une par ligne : l’IA prépare une carte pour chacune, tu vérifies, puis tu enregistres.'
          : 'L’IA te propose des citations et des formules absentes de ta collection.'}
      </AddHeader>
      <div className="mb-6 inline-flex rounded-full bg-ink/[0.05] p-1" role="tablist">
        {(
          [
            ['hasard', 'Au hasard'],
            ['liste', 'Ma liste'],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            role="tab"
            aria-selected={mode === k}
            onClick={() => setParams(k === 'liste' ? { mode: 'liste' } : {}, { replace: true })}
            className={`min-h-[36px] rounded-full px-4 text-[14px] font-medium transition ${
              mode === k ? 'bg-surface text-ink shadow-soft' : 'text-muted'
            }`}
          >
            {l}
          </button>
        ))}
      </div>
      {/* « Au hasard » reste monté : les cartes proposées ne se perdent pas en changeant d'onglet. */}
      <div hidden={mode !== 'hasard'}>
        <RandomGenerate />
      </div>
      {mode === 'liste' && <ListImport />}
    </div>
  );
}
