import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, Check, Download, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSettings } from '@/app/hooks';
import { toast } from '@/app/toastStore';
import { Sheet } from '@/components/Sheet';
import { exportData } from '@/db/backup';
import { db } from '@/db/db';
import { updateSettings } from '@/db/repo';
import { resetAllData, resetStats } from '@/db/reset';
import { useProgress } from '@/features/progress/useProgress';
import { plural } from '@/lib/text';

export type ResetKind = 'tout' | 'stats';

const nf = (n: number) => n.toLocaleString('fr-FR');

/**
 * Fenêtre de confirmation des remises à zéro : ce qui sera supprimé (avec les vrais chiffres),
 * ce qui sera gardé, les risques, une sauvegarde proposée, puis « J'ai compris » et « Je confirme ».
 */
export function ResetDialog({ kind, onClose }: { kind: ResetKind | null; onClose: () => void }) {
  const p = useProgress();
  const s = useSettings();
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => setOk(false), [kind]);
  const counts = useLiveQuery(async () => {
    const [cards, folders, imports, exams] = await Promise.all([
      db.cards.count(),
      db.folders.count(),
      db.imports.count(),
      db.gameSessions.count(),
    ]);
    return { cards, folders, imports, exams };
  }, []);

  const badges = Object.values(s.badges ?? {}).filter((b) => b && !b.lostAt).length;
  const statsLines = [
    p && p.points > 0 && `${nf(p.points)} points et le niveau ${p.level.name}`,
    p && p.streak > 0 && `ta série de ${plural(p.streak, 'jour', 'jours')}`,
    badges > 0 && plural(badges, 'badge obtenu', 'badges obtenus'),
    counts && counts.exams > 0 && `l’historique de ${plural(counts.exams, 'examen', 'examens')}`,
    'l’historique de tes révisions',
  ].filter(Boolean) as string[];

  const tout = kind === 'tout';
  const removed = tout
    ? [
        counts && plural(counts.cards, 'carte', 'cartes'),
        counts && counts.folders > 0 && plural(counts.folders, 'dossier', 'dossiers'),
        counts && counts.imports > 0 && plural(counts.imports, 'import', 'imports'),
        'tes favoris et ton calendrier de révision',
        ...statsLines,
      ].filter(Boolean)
    : [...statsLines, 'les compteurs de chaque carte (vue, réussie, ratée)'];
  const kept = tout
    ? ['ton compte et ta connexion', 'tes clés API', 'tes réglages (thème, palette, objectifs…)']
    : [
        counts
          ? `tes ${plural(counts.cards, 'carte', 'cartes')}, dossiers et imports`
          : 'tes cartes',
        'ton calendrier de révision (les cartes gardent leur rythme)',
        'ton compte, tes clés API et tes réglages',
      ];

  const backup = async () => {
    const blob = await exportData(false, null);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rhetor3-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    await updateSettings({ lastExportAt: Date.now() });
    toast('Sauvegarde exportée', { tone: 'succes' });
  };

  const confirm = async () => {
    setBusy(true);
    try {
      if (tout) await resetAllData();
      else await resetStats();
      toast(tout ? 'C’est fait : tu repars de zéro.' : 'Statistiques remises à zéro.', {
        tone: 'succes',
      });
      onClose();
    } catch {
      toast('L’opération a échoué. Rien n’a été modifié.', { tone: 'erreur' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={!!kind}
      onClose={onClose}
      title={tout ? 'Repartir de zéro ?' : 'Remettre les statistiques à zéro ?'}
      footer={
        <div className="flex gap-3">
          <button className="btn-soft flex-1" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button
            className="btn flex-[1.4] bg-danger text-white disabled:opacity-40"
            disabled={!ok || busy}
            onClick={confirm}
          >
            {busy ? 'Un instant…' : 'Je confirme'}
          </button>
        </div>
      }
    >
      <div className="space-y-4 text-[14.5px]">
        <div>
          <p className="mb-2 text-[13px] font-semibold text-danger">Sera supprimé</p>
          <ul className="space-y-1.5">
            {removed.map((t) => (
              <li key={String(t)} className="flex gap-2">
                <X size={16} className="mt-0.5 shrink-0 text-danger" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-2 text-[13px] font-semibold text-success">Sera gardé</p>
          <ul className="space-y-1.5">
            {kept.map((t) => (
              <li key={t} className="flex gap-2">
                <Check size={16} className="mt-0.5 shrink-0 text-success" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex gap-3 rounded-2xl bg-danger/10 p-3.5 text-[13.5px] leading-snug">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-danger" />
          <div className="space-y-1">
            <p>
              <b>Cette action est définitive</b> : impossible de revenir en arrière.
            </p>
            <p>Elle s’applique aussi en ligne et sur tes autres appareils.</p>
          </div>
        </div>
        <button className="btn-soft w-full" onClick={backup}>
          <Download size={17} /> Exporter une sauvegarde avant
        </button>
        <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-ink/[0.04] px-4 py-3">
          <input
            type="checkbox"
            checked={ok}
            onChange={(e) => setOk(e.target.checked)}
            className="h-5 w-5 accent-[rgb(var(--danger))]"
          />
          <span className="font-medium">J’ai compris les risques</span>
        </label>
      </div>
    </Sheet>
  );
}
