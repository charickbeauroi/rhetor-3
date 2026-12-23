import { create } from 'zustand';
import { toast } from '@/app/toastStore';
import { completeGoogleReturn } from './googleSignIn';
import {
  cloudEnabled,
  currentUser,
  NO_PERMS,
  onUserChange,
  signOut,
  type CloudUser,
} from './cloud';
import { initAccess, useAccess } from './access';

export interface Account {
  id: string;
  email?: string;
  name?: string;
  givenName?: string;
  avatar?: string;
}

interface AuthState {
  ready: boolean;
  account: Account | null;
  signOut(): Promise<void>;
}

const toAccount = (u: CloudUser | null): Account | null =>
  u ? { id: u.uid, email: u.email, name: u.name, givenName: u.givenName, avatar: u.avatar } : null;

export const useAuth = create<AuthState>((set) => ({
  ready: !cloudEnabled,
  account: null,
  signOut: async () => {
    signOut();
    useAccess.setState({ status: 'unknown', perms: NO_PERMS });
    set({ account: null });
  },
}));

/** À appeler une fois au démarrage : récupère la session (y compris au retour de Google). */
export function initAuth() {
  if (!cloudEnabled) return;
  onUserChange((u) => {
    useAuth.setState({ account: toAccount(u), ready: true });
    useAccess.setState({ status: 'unknown', perms: NO_PERMS });
    void useAccess.getState().check();
  });
  void (async () => {
    try {
      await completeGoogleReturn();
    } catch {
      toast('La connexion Google n’a pas abouti. Réessaie.', { tone: 'erreur' });
    }
    useAuth.setState({ account: toAccount(currentUser()), ready: true });
    initAccess();
  })();
}
