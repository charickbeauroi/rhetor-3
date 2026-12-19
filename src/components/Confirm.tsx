import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { Sheet } from './Sheet';

interface ConfirmOpts {
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
  /** Mot à taper pour débloquer le bouton (double confirmation). */
  typeToConfirm?: string;
}
export interface Choice {
  value: string;
  label: string;
  hint?: string;
  danger?: boolean;
}
interface ChoiceOpts {
  title: string;
  message?: string;
  choices: Choice[];
}
interface ConfirmState {
  opts: ConfirmOpts | null;
  choice: ChoiceOpts | null;
  resolve?: (v: boolean) => void;
  resolveChoice?: (v: string | null) => void;
}
const useConfirm = create<ConfirmState>(() => ({ opts: null, choice: null }));

export function confirmDialog(opts: ConfirmOpts): Promise<boolean> {
  return new Promise((resolve) => useConfirm.setState({ opts, resolve }));
}

/** Boîte à plusieurs choix ; renvoie la valeur choisie, ou null si annulé. */
export function choiceDialog(choice: ChoiceOpts): Promise<string | null> {
  return new Promise((resolveChoice) => useConfirm.setState({ choice, resolveChoice }));
}

export function ConfirmHost() {
  const { opts, choice, resolve, resolveChoice } = useConfirm();
  const [typed, setTyped] = useState('');
  useEffect(() => setTyped(''), [opts]);
  const close = (v: boolean) => {
    resolve?.(v);
    useConfirm.setState({ opts: null, resolve: undefined });
  };
  const pick = (v: string | null) => {
    resolveChoice?.(v);
    useConfirm.setState({ choice: null, resolveChoice: undefined });
  };
  const locked = !!opts?.typeToConfirm && typed.trim().toUpperCase() !== opts.typeToConfirm;
  return (
    <>
      <Sheet open={!!opts} onClose={() => close(false)} title={opts?.title}>
        {opts?.message && <p className="text-[15px] leading-relaxed text-muted">{opts.message}</p>}
        {opts?.typeToConfirm && (
          <div className="mt-5">
            <label className="label" htmlFor="type-confirm">
              Pour confirmer, tape <b className="text-danger">{opts.typeToConfirm}</b>
            </label>
            <input
              id="type-confirm"
              className="input"
              autoComplete="off"
              autoCapitalize="characters"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
          </div>
        )}
        <div className="mt-6 flex gap-3">
          <button className="btn-ghost flex-1 bg-ink/5" onClick={() => close(false)}>
            Annuler
          </button>
          <button
            disabled={locked}
            className={`btn flex-[1.4] whitespace-nowrap px-4 disabled:opacity-40 ${opts?.danger ? 'bg-danger text-white' : 'bg-accent text-accent-ink'}`}
            onClick={() => close(true)}
          >
            {opts?.confirmLabel ?? 'Confirmer'}
          </button>
        </div>
      </Sheet>
      <Sheet open={!!choice} onClose={() => pick(null)} title={choice?.title}>
        {choice?.message && (
          <p className="text-[15px] leading-relaxed text-muted">{choice.message}</p>
        )}
        <div className="mt-5 space-y-2.5">
          {choice?.choices.map((c) => (
            <button
              key={c.value}
              onClick={() => pick(c.value)}
              className={`w-full rounded-2xl px-4 py-3.5 text-left transition active:scale-[0.99] ${
                c.danger ? 'bg-danger/10 text-danger' : 'bg-ink/[0.05] text-ink'
              }`}
            >
              <span className="block text-[15px] font-semibold">{c.label}</span>
              {c.hint && <span className="mt-0.5 block text-[13px] opacity-75">{c.hint}</span>}
            </button>
          ))}
          <button className="btn-ghost w-full" onClick={() => pick(null)}>
            Annuler
          </button>
        </div>
      </Sheet>
    </>
  );
}
