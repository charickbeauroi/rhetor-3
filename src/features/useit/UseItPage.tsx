import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Copy,
  Lightbulb,
  PenTool,
  RotateCcw,
  Shuffle,
  TriangleAlert,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { db } from '@/db/db';
import { bumpDaily } from '@/db/repo';
import type { Card } from '@/db/types';
import { AIButton } from '@/components/AIButton';
import { AIErrorPanel } from '@/components/AIErrorPanel';
import { EmptyState } from '@/components/EmptyState';
import { KindBadge, Ornament, SpeakButton } from '@/components/Card3D';
import { checkUseIt } from '@/ai/services';
import type { UseItResult } from '@/ai/schemas';
import { toast } from '@/app/toastStore';
import { spring } from '@/app/hooks';
import { haptic, tone } from '@/lib/haptics';
import { POINTS } from '@/lib/score';

const VERDICT = {
  juste: { label: 'Bien employé', icon: Check, cls: 'bg-success/10 text-success' },
  presque: {
    label: 'Presque',
    icon: TriangleAlert,
    cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  faux: { label: 'À revoir', icon: X, cls: 'bg-danger/10 text-danger' },
} as const;

/** Exercice « Utilise-le » : écrire une phrase avec un mot, l'IA corrige et propose mieux. */
export function UseItPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const cards = useLiveQuery(() => db.cards.filter((c) => !!c.definition).toArray(), []);
  const [randomId, setRandomId] = useState<string | null>(null);
  const card: Card | undefined = useMemo(() => {
    if (!cards?.length) return undefined;
    const wanted = id ?? randomId;
    return cards.find((c) => c.id === wanted) ?? undefined;
  }, [cards, id, randomId]);
  const [sentence, setSentence] = useState('');
  const [result, setResult] = useState<UseItResult | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);

  const pickAnother = () => {
    if (!cards?.length) return;
    const pool = cards.filter((c) => c.id !== card?.id);
    const next = (pool.length ? pool : cards)[
      Math.floor(Math.random() * (pool.length || cards.length))
    ];
    setRandomId(next.id);
    setSentence('');
    setResult(null);
    setError(null);
    if (id) nav('/utilise-le', { replace: true });
  };

  // Sans mot choisi : un mot de la collection au hasard.
  useEffect(() => {
    if (!id && !randomId && cards?.length)
      setRandomId(cards[Math.floor(Math.random() * cards.length)].id);
  }, [id, randomId, cards]);

  const check = async () => {
    if (!card || sentence.trim().length < 4) return toast('Écris d’abord une phrase.');
    setLoading(true);
    setError(null);
    try {
      const r = await checkUseIt(card, sentence.trim());
      setResult(r);
      if (r.verdict === 'juste') {
        haptic([8, 40, 12]);
        tone('ok');
      }
      if (r.verdict !== 'faux') {
        await bumpDaily('reviewed');
        await bumpDaily('points', POINTS.reviewed);
      }
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  if (cards && !cards.length)
    return (
      <EmptyState
        icon={<PenTool size={28} />}
        title="Pas encore de phrases"
        text="Ajoute quelques cartes à ta collection pour t’entraîner à les employer."
        action={
          <Link className="btn-primary" to="/generer">
            Générer des cartes
          </Link>
        }
      />
    );
  if (!card) return null;

  const v = result ? VERDICT[result.verdict] : null;
  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-6">
        <h1 className="section-title">Utilise-le</h1>
        <p className="mt-1 text-[15px] text-muted">
          Écris un passage de discours avec{' '}
          {card.kind === 'citation' ? 'cette citation' : 'cette formule'} : l’IA vérifie l’emploi et
          te propose une version plus élégante.
        </p>
      </header>

      <section className="card-surface relative p-6 text-center">
        <div className="flex justify-center">
          <KindBadge kind={card.kind} />
        </div>
        <h2 className="term-font mt-3 text-[32px] font-medium leading-tight text-term">
          {card.term}
          <SpeakButton text={card.term} className="-my-2 ml-1 align-middle" />
        </h2>
        {card.pos && <div className="text-[13px] italic text-meta">{card.pos}</div>}
        <Ornament className="mt-3" />
        <p className="mx-auto mt-3 max-w-md text-[16px] leading-relaxed text-definition">
          {card.definition}
        </p>
        <button
          className="btn-ghost absolute right-3 top-3 min-h-[36px] px-3 text-[13px]"
          onClick={pickAnother}
        >
          <Shuffle size={15} /> Un autre
        </button>
      </section>

      <div className="mt-6">
        <label className="label flex items-center" htmlFor="sentence">
          Ta phrase
          <span className="ml-auto font-normal text-muted/70">{sentence.length} / 300</span>
        </label>
        <textarea
          id="sentence"
          rows={3}
          maxLength={300}
          className="input py-3 font-[inherit] leading-relaxed"
          value={sentence}
          onChange={(e) => {
            setSentence(e.target.value);
            if (result) setResult(null);
          }}
          placeholder={`Une phrase avec « ${card.term} »…`}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) check();
          }}
        />
        <AIButton
          className="btn-primary mt-3 w-full"
          onClick={check}
          loading={loading}
          disabled={loading}
        >
          {loading ? 'Correction…' : 'Corriger ma phrase'}
        </AIButton>
      </div>

      {error !== null && (
        <div className="mt-5">
          <AIErrorPanel error={error} />
        </div>
      )}

      <AnimatePresence>
        {result && v && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={spring}
            className="mt-6 space-y-4"
            aria-live="polite"
          >
            <div className="card-surface p-5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold ${v.cls}`}
              >
                <v.icon size={15} /> {v.label}
              </span>
              <p className="mt-3 text-[15.5px] leading-relaxed">{result.feedback}</p>
            </div>
            {result.corrected.trim() !== sentence.trim() && (
              <Suggestion title="Ta phrase corrigée" text={result.corrected} />
            )}
            <Suggestion title="Version plus élégante" text={result.better} accent />
            {result.tip && (
              <p className="flex items-start gap-2 rounded-2xl bg-ink/[0.03] p-4 text-[14px] text-muted">
                <Lightbulb size={16} className="mt-0.5 shrink-0 text-accent" /> {result.tip}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button
                className="btn-soft"
                onClick={() => {
                  setSentence('');
                  setResult(null);
                }}
              >
                <RotateCcw size={16} /> Réessayer
              </button>
              <button className="btn-primary" onClick={pickAnother}>
                <Shuffle size={16} /> Une autre phrase
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

function Suggestion({ title, text, accent }: { title: string; text: string; accent?: boolean }) {
  return (
    <div className={`rounded-3xl p-5 ${accent ? 'bg-accent-soft' : 'card-surface'}`}>
      <div className="flex items-center gap-2">
        <span
          className={`flex-1 text-[12px] font-semibold uppercase tracking-[0.1em] ${accent ? 'text-accent' : 'text-muted'}`}
        >
          {title}
        </span>
        <SpeakButton text={text} size={15} label="Écouter la phrase" />
        <button
          type="button"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-meta transition hover:bg-ink/5"
          aria-label="Copier"
          onClick={() => navigator.clipboard?.writeText(text).then(() => toast('Phrase copiée'))}
        >
          <Copy size={15} />
        </button>
      </div>
      <p className="term-font mt-1 text-[18px] leading-relaxed">{text}</p>
    </div>
  );
}
