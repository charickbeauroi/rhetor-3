import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import { Pencil, PenTool, Share2, Star, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { db } from '@/db/db';
import { toast, undoToast } from '@/app/toastStore';
import { confirmDialog } from '@/components/Confirm';
import { deleteCardsUndoable } from '@/db/repo';
import { haptic } from '@/lib/haptics';
import { router } from '@/app/router';
import { ShareSheet } from '@/features/share/ShareButtons';
import { renderCardImage } from '@/features/share/images';
import { useCardMenu, type CardMenuTarget } from './store';
import { isBuiltin } from '@/features/premium/premium';

/** Bulle d'actions d'une carte, ouverte par un appui long ou un clic droit. */
export function CardMenu() {
  const { target, x, y, close } = useCardMenu();
  const [sharing, setSharing] = useState<CardMenuTarget | null>(null);
  const live = useLiveQuery(
    async () => (target?.savedId ? await db.cards.get(target.savedId) : undefined),
    [target?.savedId],
  );
  const fav = live ? live.favorite : !!target?.card.favorite;

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onScroll = () => close();
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
    };
  }, [target, close]);

  const toggleFav = async () => {
    if (!target) return;
    haptic(8);
    if (target.savedId) {
      await db.cards.update(target.savedId, { favorite: !fav, updatedAt: Date.now() });
      toast(fav ? 'Retirée des favoris' : 'Ajoutée aux favoris', { tone: 'succes' });
    } else if (target.save) {
      const id = await target.save(true);
      if (id) {
        await db.cards.update(id, { favorite: true, updatedAt: Date.now() });
        toast('Enregistrée dans ta collection, en favori', { tone: 'succes' });
      }
    }
    close();
  };

  /** Supprime la carte de la collection, après confirmation ; « Annuler » la rétablit. */
  const remove = async () => {
    if (!target?.savedId) return;
    const id = target.savedId;
    const term = target.card.term;
    close();
    const ok = await confirmDialog({
      title: 'Supprimer cette carte ?',
      message: `« ${term} » sera retirée de ta collection.`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    haptic(8);
    const undo = await deleteCardsUndoable([id]);
    // Une carte du jour cochée ✓ redevient « non retenue ».
    await db.daily.toCollection().modify((d) => {
      for (const it of d.items) if (it.savedId === id) it.savedId = undefined;
    });
    undoToast(`« ${term} » supprimée`, undo);
  };

  // Position de la bulle : près du doigt, sans sortir de l'écran.
  const W = 232;
  const H = target?.savedId ? 284 : 138;
  const left = Math.min(Math.max(12, x - W / 2), window.innerWidth - W - 12);
  const top = y + H + 24 > window.innerHeight ? Math.max(12, y - H - 16) : y + 16;

  const item =
    'flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] transition hover:bg-ink/[0.05] active:scale-[0.98]';

  return (
    <>
      <AnimatePresence>
        {target && (
          <>
            <motion.div
              className="fixed inset-0 z-[70]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={close}
              onContextMenu={(e) => {
                e.preventDefault();
                close();
              }}
            />
            <motion.div
              role="menu"
              aria-label={`Actions pour « ${target.card.term} »`}
              initial={{ opacity: 0, scale: 0.9, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className="glass fixed z-[71] rounded-2xl p-1.5 shadow-float"
              style={{ left, top, width: W }}
            >
              <div className="term-font truncate px-3 pb-1 pt-1.5 text-[14px] text-muted">
                {target.card.term}
              </div>
              <button role="menuitem" className={item} onClick={toggleFav} autoFocus>
                <Star
                  size={18}
                  className="text-accent"
                  fill={fav ? 'currentColor' : 'none'}
                  strokeWidth={1.8}
                />
                {fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              </button>
              <button
                role="menuitem"
                className={item}
                onClick={() => {
                  setSharing(target);
                  close();
                }}
              >
                <Share2 size={18} className="text-muted" /> Partager
              </button>
              {target.savedId && (
                <>
                  <button
                    role="menuitem"
                    className={item}
                    onClick={() => {
                      close();
                      void router.navigate(`/utilise-le/${target.savedId}`);
                    }}
                  >
                    <PenTool size={18} className="text-muted" /> Utilise-le
                  </button>
                  {!isBuiltin(target.card) && (
                    <>
                      <button
                        role="menuitem"
                        className={item}
                        onClick={() => {
                          close();
                          void router.navigate(`/ajouter/${target.savedId}`);
                        }}
                      >
                        <Pencil size={18} className="text-muted" /> Modifier
                      </button>
                      <div className="mx-2 my-1 h-px bg-line" aria-hidden />
                      <button
                        role="menuitem"
                        className={`${item} text-danger hover:bg-danger/10`}
                        onClick={() => void remove()}
                      >
                        <Trash2 size={18} /> Supprimer
                      </button>
                    </>
                  )}
                </>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <ShareSheet
        open={!!sharing}
        onClose={() => setSharing(null)}
        title="Partager cette carte"
        fileName={`Rhetor-I-${(sharing?.card.term ?? 'carte').replace(/[^\p{L}\d]+/gu, '-')}`}
        make={(f) => renderCardImage(sharing!.card, f)}
      />
    </>
  );
}
