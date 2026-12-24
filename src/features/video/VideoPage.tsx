import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  CheckCheck,
  ExternalLink,
  Loader2,
  Play,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Card } from '@/db/types';
import { Card3D } from '@/components/Card3D';
import { Sheet } from '@/components/Sheet';
import { WaitBar } from '@/components/WaitBar';
import { AIButton } from '@/components/AIButton';
import { useOnline } from '@/app/hooks';
import { toast } from '@/app/toastStore';
import { haptic } from '@/lib/haptics';
import { normalizeTerm } from '@/lib/normalize';
import { plural } from '@/lib/text';
import { AddHeader } from '@/features/add/AddTabs';
import { SaveToggle } from '@/features/home/DailyCards';
import { useCollectionTerms } from '@/features/inbox/InboxCards';
import { APP_ID } from '@/sync/app';
import {
  mmss,
  nextVideoFolderName,
  SERIES_SIZE,
  setVideoFolder,
  toggleVideoCard,
  useVideo,
  videoFolderExists,
  watchUrl,
  type VideoItem,
} from './video';

/** Fenêtre « Dans quel dossier ? » : « Vidéo 1 » par défaut, nom modifiable (30 caractères). */
function FolderAsk({
  open,
  count,
  onDone,
  onCancel,
}: {
  open: boolean;
  count: number;
  onDone: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  useEffect(() => {
    if (open) void nextVideoFolderName().then(setName);
  }, [open]);
  return (
    <Sheet open={open} onClose={onCancel} title="Dans quel dossier ?">
      <div className="space-y-4">
        <p className="text-[14px] text-muted">
          {count > 1 ? `Tes ${count} cartes` : 'Ta carte'} et les prochaines que tu garderas de
          cette vidéo iront dans ce dossier. Tu pourras le renommer à tout moment.
        </p>
        <div>
          <label className="label" htmlFor="video-folder">
            Nom du dossier
          </label>
          <input
            id="video-folder"
            className="input"
            value={name}
            maxLength={30}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && name.trim() && onDone(name)}
          />
          <p className="mt-1 text-right text-[12px] text-muted">{name.length} / 30</p>
        </div>
        <button className="btn-primary w-full" disabled={!name.trim()} onClick={() => onDone(name)}>
          Valider
        </button>
      </div>
    </Sheet>
  );
}

const GOAL_TEXT: Record<string, string> = {
  r1: 'les mots et expressions qui enrichissent ton vocabulaire',
  r2: 'les mots passe-partout à mieux dire et les fautes de français entendues',
  r3: 'les citations, formules et techniques de prise de parole',
};

function Thumb({ videoId, className = '' }: { videoId: string; className?: string }) {
  return (
    <img
      src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`}
      alt=""
      loading="lazy"
      className={`shrink-0 rounded-xl bg-ink/5 object-cover ${className}`}
    />
  );
}

function SeriesView() {
  const { current: v, build, building, scanning } = useVideo();
  const terms = useCollectionTerms();
  const [series, setSeries] = useState(0);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [asking, setAsking] = useState<Card[] | null>(null);
  const total = v ? Math.ceil(v.items.length / SERIES_SIZE) : 0;

  useEffect(() => {
    if (!v) return;
    void build(series);
    // La série suivante se prépare pendant qu'on regarde celle-ci.
    if (series + 1 < total) void build(series + 1);
  }, [v?.id, series, total, build]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!v) return null;
  const items = v.items.slice(series * SERIES_SIZE, (series + 1) * SERIES_SIZE);
  const ready = items
    .map((i) => ({ item: i, card: v.cards[normalizeTerm(i.term)] }))
    .filter((x): x is { item: VideoItem; card: Card } => !!x.card);
  const cur = ready[Math.min(idx, ready.length - 1)];
  const isBuilding = building.includes(series) && ready.length < items.length;
  const savedHere = ready.filter((r) => terms?.has(normalizeTerm(r.card.term))).length;

  const go = (s: number) => {
    setSeries(Math.max(0, Math.min(total - 1, s)));
    setIdx(0);
    setFlipped(false);
  };
  /** Enregistre des cartes dans le dossier de la vidéo ; le demande d'abord s'il n'existe pas. */
  const store = async (list: Card[], folderId?: string) => {
    const needsFolder = list.some((c) => (c.kind as string) !== 'piege');
    let fid = folderId;
    if (!fid && needsFolder) {
      if (!(await videoFolderExists(v))) return setAsking(list);
      fid = v.folderId;
    }
    let n = 0;
    for (const c of list) {
      const r = await toggleVideoCard(c, fid);
      if (r === 'saved') n++;
      else if (r === 'duplicate' && list.length === 1)
        toast(`« ${c.term} » est déjà dans ta collection.`);
    }
    if (n) haptic([6, 30, 6]);
    if (list.length > 1)
      toast(n ? `${plural(n, 'carte enregistrée', 'cartes enregistrées')}` : 'Rien de nouveau.', {
        tone: n ? 'succes' : undefined,
      });
  };
  const toggle = async (card: Card) => {
    // Déjà enregistrée : on la retire (pas besoin de dossier).
    if (terms?.has(normalizeTerm(card.term))) {
      const r = await toggleVideoCard(card);
      if (r === 'duplicate') toast(`« ${card.term} » est déjà dans ta collection.`);
      return;
    }
    await store([card]);
  };
  const saveAll = () =>
    store(ready.map((r) => r.card).filter((c) => !terms?.has(normalizeTerm(c.term))));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <section className="flex flex-col items-center">
        <div className="mb-4 flex w-full max-w-[340px] items-center justify-between">
          <button
            className="btn-icon"
            onClick={() => go(series - 1)}
            disabled={series === 0}
            aria-label="Série précédente"
          >
            <ChevronLeft size={20} />
          </button>
          <div className="text-center">
            <div className="text-[15px] font-semibold">
              Série {series + 1} / {total || 1}
            </div>
            <div className="text-[12.5px] text-muted">
              {ready.length
                ? `Carte ${Math.min(idx, ready.length - 1) + 1} / ${items.length}`
                : ' '}
            </div>
          </div>
          <button
            className="btn-icon"
            onClick={() => go(series + 1)}
            disabled={series >= total - 1}
            aria-label="Série suivante"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        {cur ? (
          <motion.div
            key={`${series}-${idx}`}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.6}
            onDragEnd={(_, info) => {
              if (info.offset.x < -80) {
                if (idx < ready.length - 1) {
                  setIdx(idx + 1);
                  setFlipped(false);
                } else if (series < total - 1) go(series + 1);
              } else if (info.offset.x > 80) {
                if (idx > 0) {
                  setIdx(idx - 1);
                  setFlipped(false);
                } else if (series > 0) go(series - 1);
              }
            }}
            className="relative aspect-[3/4] w-full max-w-[340px]"
          >
            <Card3D card={cur.card} flipped={flipped} onFlip={setFlipped} cornerSpace />
            <SaveToggle
              saved={!!terms?.has(normalizeTerm(cur.card.term))}
              term={cur.card.term}
              onToggle={() => void toggle(cur.card)}
            />
          </motion.div>
        ) : (
          <div className="flex aspect-[3/4] w-full max-w-[340px] flex-col items-center justify-center gap-5 rounded-[28px] bg-surface p-8 text-center shadow-soft">
            <Loader2 size={30} className="animate-spin text-accent" />
            <WaitBar
              key={`${v.id}-${series}`}
              expected={35}
              label="Préparation des cartes de la série"
              detail="Définitions, exemples et exercices"
            />
          </div>
        )}

        {cur && (
          <div className="mt-4 w-full max-w-[340px] rounded-2xl bg-surface/80 p-3.5 text-[13.5px] shadow-soft">
            <p className="italic leading-snug text-example">« {cur.item.quote} »</p>
            <a
              href={watchUrl(v.videoId, cur.item.t)}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 font-medium text-accent"
            >
              <Play size={14} /> Écouter à {mmss(cur.item.t)}
            </a>
          </div>
        )}

        <div className="mt-4 flex w-full max-w-[340px] items-center justify-between gap-2">
          <button
            className="btn-ghost min-h-[38px] px-3 text-[13.5px]"
            onClick={() => {
              setIdx(Math.max(0, idx - 1));
              setFlipped(false);
            }}
            disabled={idx === 0}
          >
            <ChevronLeft size={15} /> Précédente
          </button>
          <button
            className="btn-ghost min-h-[38px] px-3 text-[13.5px]"
            onClick={() => {
              if (idx < ready.length - 1) {
                setIdx(idx + 1);
                setFlipped(false);
              } else go(series + 1);
            }}
            disabled={!cur || (idx >= ready.length - 1 && series >= total - 1)}
          >
            Suivante <ChevronRight size={15} />
          </button>
        </div>
        {isBuilding && ready.length > 0 && (
          <div className="mt-3 w-full max-w-[340px]">
            <WaitBar
              expected={30}
              done={ready.length / items.length}
              label={`${ready.length} / ${items.length} cartes prêtes`}
            />
          </div>
        )}
        <FolderAsk
          open={!!asking}
          count={asking?.length ?? 1}
          onCancel={() => setAsking(null)}
          onDone={(name) => {
            const list = asking ?? [];
            setAsking(null);
            void setVideoFolder(name).then((fid) => store(list, fid));
          }}
        />
      </section>

      <aside className="card-surface h-fit space-y-3 p-5">
        <div className="flex gap-3">
          <Thumb videoId={v.videoId} className="h-[54px] w-[96px]" />
          <div className="min-w-0">
            <div className="line-clamp-2 text-[14.5px] font-semibold leading-snug">{v.title}</div>
            <a
              href={v.url}
              target="_blank"
              rel="noreferrer"
              className="mt-0.5 inline-flex items-center gap-1 text-[12.5px] text-accent"
            >
              Ouvrir sur YouTube <ExternalLink size={12} />
            </a>
          </div>
        </div>
        <p className="text-[13.5px] text-muted">
          {plural(v.items.length, 'élément repéré', 'éléments repérés')}
          {scanning ? ' · analyse en cours…' : ''}
          {savedHere
            ? ` · ${savedHere} enregistrée${savedHere > 1 ? 's' : ''} dans cette série`
            : ''}
        </p>
        <button
          className="btn-soft w-full"
          onClick={() => void saveAll()}
          disabled={!ready.length || savedHere === ready.length}
        >
          <CheckCheck size={17} /> Enregistrer toute la série
        </button>
        <p className="text-[12px] text-muted">
          Glisse la carte pour passer à la suivante. Les cartes enregistrées vont dans le dossier de
          la vidéo.
        </p>
      </aside>
    </div>
  );
}

export function VideoPage() {
  const online = useOnline();
  const { list, current, scanning, error, noKey, analyze, open, close, remove } = useVideo();
  const [url, setUrl] = useState('');
  const recent = useMemo(() => list.slice(0, 3), [list]);

  return (
    <div className="pb-8">
      <AddHeader>
        Colle le lien d’une vidéo YouTube : l’IA la regarde et relève {GOAL_TEXT[APP_ID] ?? ''}.
      </AddHeader>

      {!current && (
        <div className="space-y-5">
          <section className="card-surface space-y-4 p-5 sm:p-6">
            <label className="label" htmlFor="yt-url">
              Lien de la vidéo (publique)
            </label>
            <input
              id="yt-url"
              className="input"
              inputMode="url"
              placeholder="https://www.youtube.com/watch?v=…"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && online && void analyze(url)}
            />
            <AIButton onClick={() => void analyze(url)} disabled={!url.trim()}>
              <Sparkles size={18} /> Analyser la vidéo
            </AIButton>
            <p className="text-[12.5px] text-muted">
              Avec ta clé Google Gemini. L’IA parcourt la première heure de la vidéo, puis te
              présente les cartes par séries de 10.
            </p>
          </section>
          {recent.length > 0 && (
            <section className="card-surface p-5">
              <h2 className="mb-2 text-[16px] font-semibold">Tes dernières vidéos</h2>
              <ul className="divide-y divide-line/70">
                {recent.map((v) => (
                  <li key={v.id} className="flex items-center gap-3 py-2.5">
                    <button
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      onClick={() => open(v.id)}
                    >
                      <Thumb videoId={v.videoId} className="h-[45px] w-[80px]" />
                      <span className="min-w-0">
                        <span className="line-clamp-1 text-[14.5px] font-medium">{v.title}</span>
                        <span className="text-[12.5px] text-muted">
                          {plural(v.items.length, 'élément', 'éléments')}
                          {v.done ? '' : ' · analyse à terminer'}
                        </span>
                      </span>
                    </button>
                    <button
                      className="btn-icon h-9 w-9"
                      aria-label="Oublier cette vidéo"
                      onClick={() => remove(v.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-2xl bg-danger/10 p-4 text-[14px]" role="alert">
          <p className="text-danger">{error}</p>
          {noKey && (
            <Link
              to="/parametres#ia"
              className="mt-2 inline-block font-medium text-accent underline"
            >
              Ajouter une clé Gemini
            </Link>
          )}
        </div>
      )}

      {current && (
        <div className="space-y-4">
          <button className="btn-ghost -ml-2 px-3" onClick={close}>
            <ChevronLeft size={17} /> Autre vidéo
          </button>
          {current.items.length === 0 ? (
            <div className="card-surface flex flex-col items-center p-8 text-center">
              {scanning ? (
                <div className="w-full max-w-md space-y-4">
                  <Loader2 size={30} className="mx-auto animate-spin text-accent" />
                  <WaitBar
                    expected={50}
                    label="L’IA regarde les 10 premières minutes de la vidéo"
                    detail="Les premières cartes arrivent juste après"
                  />
                </div>
              ) : (
                <>
                  <p className="text-[16px] font-semibold">Rien d’intéressant repéré</p>
                  <p className="mt-1 text-[13.5px] text-muted">
                    Essaie une vidéo où l’on parle davantage, en français.
                  </p>
                  {!current.done && online && (
                    <button className="btn-soft mt-4" onClick={() => void analyze(current.url)}>
                      Reprendre l’analyse
                    </button>
                  )}
                </>
              )}
            </div>
          ) : (
            <>
              {scanning && (
                <div className="card-surface p-4">
                  <WaitBar
                    key={current.segments}
                    expected={50}
                    label={`Analyse de la suite : ${mmss(current.segments * 600)} à ${mmss((current.segments + 1) * 600)}`}
                    detail={`${current.items.length} éléments déjà repérés · tu peux parcourir les cartes en attendant`}
                  />
                </div>
              )}
              {!current.done && !scanning && online && (
                <button
                  className="btn-ghost text-[13.5px]"
                  onClick={() => void analyze(current.url)}
                >
                  Continuer l’analyse de la vidéo
                </button>
              )}
              <SeriesView />
            </>
          )}
        </div>
      )}
    </div>
  );
}
