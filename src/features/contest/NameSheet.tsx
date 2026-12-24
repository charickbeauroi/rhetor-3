import { useEffect, useState } from 'react';
import { Sheet } from '@/components/Sheet';
import { contestApi, ContestError } from './contest';

type Choice = 'prenom' | 'pseudo';

/**
 * Nom affiché dans les classements. Avant le premier concours : garder son prénom
 * (proposé par défaut) ou choisir un pseudo. Modifiable ensuite dans le Palmarès.
 */
export function NameSheet({
  open,
  current,
  suggested,
  onClose,
  onSaved,
}: {
  open: boolean;
  current?: string;
  suggested: string;
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const [choice, setChoice] = useState<Choice>('prenom');
  const [first, setFirst] = useState(suggested);
  const [pseudo, setPseudo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (current && current !== suggested) {
      setChoice('pseudo');
      setPseudo(current);
      setFirst(suggested);
    } else {
      setChoice('prenom');
      setFirst(current ?? suggested);
      setPseudo('');
    }
  }, [open, current, suggested]);

  const value = (choice === 'prenom' ? first : pseudo).trim();

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const r = await contestApi.setName(value);
      onSaved(r.name);
    } catch (e) {
      setError(e instanceof ContestError ? e.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  };

  const option = (id: Choice, title: string, hint: string, input: React.ReactNode) => (
    <label
      className={`block cursor-pointer rounded-2xl border p-4 transition ${choice === id ? 'border-accent bg-accent-soft/60' : 'border-line'}`}
    >
      <span className="flex items-start gap-3">
        <input
          type="radio"
          name="concours-nom"
          className="mt-1 accent-[rgb(var(--accent))]"
          checked={choice === id}
          onChange={() => setChoice(id)}
        />
        <span className="flex-1">
          <span className="block text-[15.5px] font-semibold">{title}</span>
          <span className="block text-[13.5px] text-muted">{hint}</span>
          {choice === id && <span className="mt-3 block">{input}</span>}
        </span>
      </span>
    </label>
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={current ? 'Mon nom dans les classements' : 'Ton nom dans les classements'}
      footer={
        <button
          className="btn-primary w-full"
          onClick={() => void save()}
          disabled={saving || value.length < 2}
        >
          {saving ? 'Enregistrement…' : current ? 'Enregistrer' : 'Valider et commencer'}
        </button>
      }
    >
      <p className="mb-4 text-[14.5px] text-muted">
        C’est ce nom que les autres joueurs verront sur le podium et dans le classement. Tu pourras
        le changer quand tu veux.
      </p>
      <div className="space-y-3">
        {option(
          'prenom',
          'Garder mon prénom',
          'Conseillé : ton prénom seul, sans ton nom de famille.',
          <input
            className="input w-full"
            value={first}
            maxLength={24}
            onChange={(e) => setFirst(e.target.value)}
            aria-label="Prénom"
            autoFocus
          />,
        )}
        {option(
          'pseudo',
          'Choisir un pseudo',
          'Un surnom qui te ressemble, de 2 à 24 caractères.',
          <input
            className="input w-full"
            value={pseudo}
            maxLength={24}
            placeholder="Ex. Le Verbe d’Or"
            onChange={(e) => setPseudo(e.target.value)}
            aria-label="Pseudo"
            autoFocus
          />,
        )}
      </div>
      {error && <p className="mt-3 text-[14px] text-danger">{error}</p>}
    </Sheet>
  );
}
