import { create } from 'zustand';
import { listMembers, listTeam, type Member, type TeamMember } from '@/sync/admin';

/** Inscrits et équipe, chargés une fois puis gardés le temps de la visite. */
interface MembersState {
  members: Member[] | null;
  team: TeamMember[] | null;
  loading: boolean;
  error: string | null;
  load(force?: boolean): Promise<void>;
  patch(uid: string, p: Partial<Member>): void;
  setTeam(team: TeamMember[]): void;
}

export const errorText = (e: unknown) => {
  const s = (e as { status?: number }).status;
  if (s === 403) return 'Tu n’as pas le droit de voir ces informations.';
  if (!navigator.onLine) return 'Hors ligne : l’espace admin a besoin d’Internet.';
  return e instanceof Error ? e.message : 'Une erreur est survenue.';
};

export const useMembers = create<MembersState>((set, get) => ({
  members: null,
  team: null,
  loading: false,
  error: null,
  load: async (force = false) => {
    if (get().loading || (!force && get().members)) return;
    set({ loading: true, error: null });
    try {
      const [members, team] = await Promise.all([
        listMembers(),
        listTeam().catch(() => [] as TeamMember[]),
      ]);
      set({ members, team, loading: false });
    } catch (e) {
      set({ loading: false, error: errorText(e) });
    }
  },
  patch: (uid, p) =>
    set({ members: get().members?.map((m) => (m.uid === uid ? { ...m, ...p } : m)) ?? null }),
  setTeam: (team) => set({ team }),
}));
