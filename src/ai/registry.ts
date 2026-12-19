import type { AIAdapter } from './types';

// Chaque fichier de ./providers exporte `adapter`. Ajouter un fournisseur = créer un fichier.
const modules = import.meta.glob<{ adapter: AIAdapter }>('./providers/*.ts', { eager: true });

export const adapters: Record<string, AIAdapter> = Object.fromEntries(
  Object.values(modules).map((m) => [m.adapter.type, m.adapter]),
);

export function getAdapter(type: string): AIAdapter {
  const a = adapters[type];
  if (!a) throw new Error(`Fournisseur inconnu : ${type}`);
  return a;
}
