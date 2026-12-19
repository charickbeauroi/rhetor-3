import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { BadgeId } from '@/db/types';
import { db } from '@/db/db';
import { getSettings, updateSettings } from '@/db/repo';
import { Sheet } from '@/components/Sheet';
import { Confetti } from '@/components/Confetti';
import { haptic, tone } from '@/lib/haptics';
import { ShareButtons } from '@/features/share/ShareButtons';
import { renderBadgeImage, renderLevelImage } from '@/features/share/images';
import { badgeById, RANK_LABEL, reconcile } from './badges';
import { BadgeArt } from './BadgeArt';
import { LEVELS } from './levels';
import { useProgress } from './useProgress';

type Celebration =
  | { type: 'badge'; id: BadgeId; at: number; again: boolean }
  | { type: 'level'; index: number; points: number };

/**
 * Surveille la progression : enregistre les badges gagnés, reconquis ou perdus, et fête
 * les nouveaux badges et les passages de niveau (avec partage en image).
 */
export function ProgressWatcher() {
  const p = useProgress();
  const [queue, setQueue] = useState<Celebration[]>([]);
  const busy = useRef(false);

  useEffect(() => {
    if (!p || busy.current) return;
    busy.current = true;
    (async () => {
      const s = await getSettings();
      const history = s.badges ?? {};
      const now = Date.now();
      const r = reconcile(p.met, history, now);
      const patch: Parameters<typeof updateSettings>[0] = {};
      const add: Celebration[] = [];
      if (r.changed) {
        patch.badges = r.next;
        for (const id of r.gained) add.push({ type: 'badge', id, at: now, again: !!history[id] });
      }
      // Premier lancement de cette version : on note le niveau sans le fêter.
      if (s.levelSeen === undefined) patch.levelSeen = p.level.index;
      else if (p.level.index > s.levelSeen) {
        patch.levelSeen = p.level.index;
        add.push({ type: 'level', index: p.level.index, points: p.points });
      }
      if (Object.keys(patch).length) await updateSettings(patch);
      if (add.length) setQueue((q) => [...q, ...add]);
    })().finally(() => {
      busy.current = false;
    });
  }, [p]);

  const cur = queue[0];
  useEffect(() => {
    if (!cur) return;
    haptic([10, 40, 14]);
    tone('ok');
  }, [cur]);
  const close = () => setQueue((q) => q.slice(1));

  return (
    <>
      <Confetti fire={!!cur} key={queue.length} />
      <Sheet
        open={!!cur}
        onClose={close}
        title={cur?.type === 'level' ? 'Nouveau niveau' : 'Nouveau badge'}
      >
        {cur?.type === 'badge' && <BadgeCelebration c={cur} />}
        {cur?.type === 'level' && <LevelCelebration c={cur} />}
        <button className="btn-ghost mt-3 w-full" onClick={close}>
          Continuer
        </button>
      </Sheet>
    </>
  );
}

function BadgeCelebration({ c }: { c: Extract<Celebration, { type: 'badge' }> }) {
  const b = badgeById(c.id);
  return (
    <div className="text-center">
      <motion.div
        initial={{ scale: 0.6, opacity: 0, rotate: -8 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 16 }}
      >
        <BadgeArt id={c.id} state="obtenu" size={150} />
      </motion.div>
      <div className="mt-4 text-[12px] font-semibold uppercase tracking-[0.12em] text-accent">
        {c.again ? 'Badge reconquis' : `Badge ${RANK_LABEL[b.rank]}`}
      </div>
      <h2 className="term-font mt-1 text-[30px] font-medium">{b.name}</h2>
      <p className="mx-auto mt-2 max-w-xs text-[14.5px] leading-relaxed text-muted">
        {b.criterion}
      </p>
      <div className="mt-5 flex justify-center">
        <ShareButtons
          className="btn-primary px-6"
          label="Partager mon badge"
          title="Partager mon badge"
          fileName={`Rhetor-I-badge-${b.name.replace(/[^\p{L}\d]+/gu, '-')}`}
          make={(f) => renderBadgeImage(c.id, c.at, f)}
        />
      </div>
    </div>
  );
}

function LevelCelebration({ c }: { c: Extract<Celebration, { type: 'level' }> }) {
  return (
    <div className="text-center">
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        className="mx-auto flex h-28 w-28 items-center justify-center rounded-full bg-accent text-[40px] font-semibold text-accent-ink shadow-float"
      >
        {c.index + 1}
      </motion.div>
      <h2 className="term-font mt-5 text-[32px] font-medium">{LEVELS[c.index].name}</h2>
      <p className="mt-1 text-[14.5px] text-muted">
        {c.points.toLocaleString('fr-FR')} points · niveau {c.index + 1} sur {LEVELS.length}
      </p>
      <div className="mt-5 flex justify-center">
        <ShareButtons
          className="btn-primary px-6"
          label="Partager mon niveau"
          title="Partager mon niveau"
          fileName={`Rhetor-I-niveau-${LEVELS[c.index].name}`}
          make={(f) => renderLevelImage(c.index, c.points, f)}
        />
      </div>
    </div>
  );
}

/** Dernières pertes de badge pas encore signalées sur l'accueil. */
export async function unseenLosses(): Promise<{ id: BadgeId; key: string }[]> {
  const s = await db.settings.get('main');
  const seen = new Set(s?.lostSeen ?? []);
  return Object.entries(s?.badges ?? {})
    .filter(([, h]) => h?.lostAt)
    .map(([id, h]) => ({ id: id as BadgeId, key: `${id}:${h!.lostAt}` }))
    .filter((x) => !seen.has(x.key));
}
