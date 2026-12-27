import { useEffect, useState } from 'react';
import { HardDrive, Trash2 } from 'lucide-react';
import type { Table } from 'dexie';
import { db } from '@/db/db';
import { toast } from '@/app/toastStore';
import { confirmDialog } from '@/components/Confirm';

const mb = (b: number) =>
  b < 1024 * 1024
    ? `${Math.max(1, Math.round(b / 1024))} Ko`
    : `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`;

/** Paramètres › Données : place occupée sur l'appareil, et nettoyage des enregistrements audio. */
export function StorageInfo() {
  const recordings = (db as unknown as { recordings?: Table<{ audio?: Blob }> }).recordings;
  const [used, setUsed] = useState<number | null>(null);
  const [cards, setCards] = useState(0);
  const [audio, setAudio] = useState<{ n: number; bytes: number } | null>(null);

  const load = async () => {
    setCards(await db.cards.count());
    if (recordings) {
      const all = await recordings.toArray();
      setAudio({ n: all.length, bytes: all.reduce((t, r) => t + (r.audio?.size ?? 0), 0) });
    }
    try {
      const est = await navigator.storage?.estimate?.();
      setUsed(est?.usage ?? null);
    } catch {
      setUsed(null);
    }
  };
  useEffect(() => {
    void load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const clearAudio = async () => {
    if (!recordings) return;
    const ok = await confirmDialog({
      title: 'Supprimer les enregistrements audio ?',
      message:
        'Tes enregistrements d’exercices oraux seront effacés de cet appareil. Tes cartes et tes résultats restent.',
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    await recordings.clear();
    toast('Enregistrements supprimés.', { tone: 'succes' });
    void load();
  };

  return (
    <div className="rounded-2xl bg-ink/[0.03] p-4">
      <div className="flex items-center gap-2 text-[15px] font-semibold">
        <HardDrive size={17} className="text-accent" /> Espace utilisé sur cet appareil
        <span className="ml-auto tabular-nums text-muted">{used === null ? '—' : mb(used)}</span>
      </div>
      <ul className="mt-2 space-y-1 text-[13.5px] text-muted">
        <li>
          {cards} carte{cards > 1 ? 's' : ''} : très léger (moins de 2 Ko chacune)
        </li>
        {audio && (
          <li>
            {audio.n} enregistrement{audio.n > 1 ? 's' : ''} audio · {mb(audio.bytes)}
          </li>
        )}
      </ul>
      <p className="mt-2 text-[12.5px] text-muted">
        Tes cartes sont aussi gardées sur ton compte Rhetor : si tu effaces les données de
        l’appareil, elles reviennent à la prochaine connexion.
      </p>
      {audio && audio.n > 0 && (
        <button className="btn-soft mt-3 w-full text-[14px]" onClick={() => void clearAudio()}>
          <Trash2 size={16} /> Supprimer mes enregistrements audio
        </button>
      )}
    </div>
  );
}
