import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import { db } from '@/db/db';
import { newCard } from '@/db/defaults';
import { saveCard } from '@/db/repo';
import { Card3D } from '@/components/Card3D';
import { useOnline, useSettings } from '@/app/hooks';
import { toast } from '@/app/toastStore';
import { confirmDialog } from '@/components/Confirm';
import { normalizeTerm } from '@/lib/normalize';
import { haptic } from '@/lib/haptics';
import { applyForm, blankForm, lengthProblems } from '@/features/editor/cardForm';
import { useCardEditor } from '@/features/editor/useCardEditor';
import { AIActions, CardFields, EditorNotes, SuggestionPanel } from '@/features/editor/CardEditor';
import { AddHeader } from './AddTabs';
import { BUILTIN_TEXT } from '@/features/premium/premium';

export function AddPage() {
  const { limits } = useSettings();
  const limitsRef = useRef(limits);
  limitsRef.current = limits;
  const { id } = useParams();
  const nav = useNavigate();
  const online = useOnline();
  const [flipped, setFlipped] = useState(false);
  const ed = useCardEditor(newCard({ term: '' }), { onFilled: () => setFlipped(true) });
  const { reset } = ed;

  useEffect(() => {
    if (!id) {
      reset(newCard({ term: '' }), blankForm(limitsRef.current));
      return;
    }
    db.cards.get(id).then((c) => {
      if (!c) return nav('/collection', { replace: true });
      if (c.builtin) {
        toast(BUILTIN_TEXT);
        return nav('/collection', { replace: true });
      }
      reset(c);
    });
  }, [id, nav, reset]);

  const save = async () => {
    const { form, base } = ed;
    const term = form.term.trim();
    if (!term) return toast('La phrase est obligatoire.', { tone: 'erreur' });
    const over = lengthProblems(form, limits);
    if (over) return toast(over, { tone: 'erreur', duration: 5000 });
    const n = normalizeTerm(term);
    const dup = await db.cards
      .filter((c) => c.id !== base.id && normalizeTerm(c.term) === n)
      .first();
    if (
      dup &&
      !(await confirmDialog({
        title: 'Cette phrase existe déjà',
        message: `« ${dup.term} » est déjà dans ta collection. Enregistrer quand même ?`,
        confirmLabel: 'Enregistrer',
      }))
    )
      return;
    const isNew = !(await db.cards.get(base.id));
    const card = applyForm(base, form);
    card.pendingCompletion = !card.definition;
    card.note = ed.note ?? undefined;
    await saveCard(card, isNew);
    haptic([8, 40, 8]);
    toast(
      card.pendingCompletion
        ? 'Enregistré — sera complété avec l’IA plus tard'
        : isNew
          ? 'Carte ajoutée'
          : 'Carte modifiée',
      { tone: 'succes' },
    );
    if (id) nav(-1);
    else {
      reset(newCard({ term: '' }), { ...blankForm(limits), kind: form.kind, level: form.level });
      setFlipped(false);
    }
  };

  return (
    <div>
      {id ? (
        <header className="mb-6">
          <h1 className="section-title">Modifier la carte</h1>
          <p className="mt-1 text-[15px] text-muted">
            Modifie toi-même, puis laisse l’IA compléter ou corriger.
          </p>
        </header>
      ) : (
        <AddHeader>Remplis toi-même, puis laisse l’IA compléter ou corriger.</AddHeader>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <form
          className="order-2 space-y-5 lg:order-1"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <CardFields ed={ed} limits={limits} />
          <EditorNotes ed={ed} />
          <SuggestionPanel ed={ed} />
          <AIActions ed={ed} />
          <button type="submit" className="btn-primary w-full">
            <Check size={18} />
            {!online && !ed.form.definition.trim()
              ? 'Enregistrer, compléter plus tard'
              : 'Enregistrer'}
          </button>
        </form>

        <aside className="order-1 lg:order-2">
          <div className="lg:sticky lg:top-10">
            <div className="mb-3 text-[13px] font-medium text-muted">Aperçu</div>
            <div className="mx-auto max-w-[300px] lg:max-w-none">
              {ed.loading ? (
                <div className="card-surface aspect-[3/4] space-y-4 p-6">
                  <div className="skeleton h-7 w-2/3" />
                  <div className="skeleton h-4 w-1/3" />
                  <div className="skeleton h-4 w-full" />
                  <div className="skeleton h-4 w-5/6" />
                  <div className="skeleton mt-6 h-4 w-full" />
                  <div className="skeleton h-4 w-4/5" />
                </div>
              ) : (
                <Card3D
                  card={{ ...ed.draft, term: ed.draft.term || 'Ta phrase' }}
                  flipped={flipped}
                  onFlip={setFlipped}
                />
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
