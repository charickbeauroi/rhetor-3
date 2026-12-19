import { FileSpreadsheet } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ImportBatch } from '@/db/types';
import { Sheet } from '@/components/Sheet';
import { choiceDialog } from '@/components/Confirm';
import { toast, undoToast } from '@/app/toastStore';
import { plural } from '@/lib/text';
import { deleteImport, renameImport } from './imports';

/** Renommer ou supprimer un import. */
export function ImportEditor({
  batch,
  count,
  onClose,
  onDeleted,
}: {
  batch: ImportBatch | null;
  count: number;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [name, setName] = useState('');
  useEffect(() => setName(batch?.name ?? ''), [batch]);
  if (!batch) return null;

  const save = async () => {
    if (!name.trim()) return toast('Donne un nom à l’import.');
    await renameImport(batch.id, name);
    onClose();
  };
  const remove = async () => {
    const choice = await choiceDialog({
      title: `Supprimer « ${batch.name} » ?`,
      message: count ? `Cet import contient ${plural(count, 'carte')}.` : 'Cet import est vide.',
      choices: [
        {
          value: 'import',
          label: 'Supprimer l’import seulement',
          hint: 'Les cartes restent dans ta collection et dans leurs dossiers.',
        },
        ...(count
          ? [
              {
                value: 'all',
                label: `Supprimer l’import et ses ${plural(count, 'carte')}`,
                hint: 'Les cartes sont effacées de ta collection.',
                danger: true,
              },
            ]
          : []),
      ],
    });
    if (!choice) return;
    const undo = await deleteImport(batch.id, choice === 'all');
    undoToast(
      choice === 'all'
        ? `Import et ${plural(count, 'carte supprimée', 'cartes supprimées')}`
        : 'Import supprimé',
      undo,
    );
    onClose();
    onDeleted();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="Import"
      footer={
        <div className="flex gap-3">
          <button className="btn-ghost flex-1 text-danger" onClick={remove}>
            Supprimer
          </button>
          <button className="btn-primary flex-1" onClick={save}>
            Enregistrer
          </button>
        </div>
      }
    >
      <div className="mb-4 flex items-center gap-3 text-[14px] text-muted">
        <FileSpreadsheet size={18} className="text-accent" />
        {batch.fileName ?? 'Fichier importé'} ·{' '}
        {new Date(batch.createdAt).toLocaleDateString('fr-FR', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })}
      </div>
      <label className="label" htmlFor="imp-name">
        Nom
      </label>
      <input
        id="imp-name"
        className="input"
        maxLength={40}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && save()}
      />
    </Sheet>
  );
}
