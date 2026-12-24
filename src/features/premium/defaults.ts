import { db } from '@/db/db';
import { normalizeTerm } from '@/lib/normalize';
import { installStarterPack, STARTER_TERMS } from '@/features/starter/starterPack';

/**
 * Cartes Rhetor par défaut, présentes chez tout le monde (version gratuite comprise) :
 * ajoute celles qui manquent et verrouille celles du pack installées auparavant.
 */
export async function ensureBuiltinCards(): Promise<number> {
  const added = await installStarterPack();
  const terms = new Set(STARTER_TERMS.map(normalizeTerm));
  await db.cards
    .filter((c) => !c.builtin && !!c.tags?.includes('départ') && terms.has(normalizeTerm(c.term)))
    .modify((c) => {
      c.builtin = true;
      c.updatedAt = Date.now();
    });
  return added;
}
