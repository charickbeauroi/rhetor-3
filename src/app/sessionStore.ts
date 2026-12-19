import { create } from 'zustand';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface SessionState {
  online: boolean;
  /** Clé AES dérivée du code (en mémoire seulement). */
  cryptoKey: CryptoKey | null;
  locked: boolean;
  activeProvider: string | null;
  installEvent: BeforeInstallPromptEvent | null;
  setOnline(v: boolean): void;
  unlock(k: CryptoKey): void;
  setLocked(v: boolean): void;
  setActiveProvider(label: string | null): void;
  setInstallEvent(e: BeforeInstallPromptEvent | null): void;
}

export const useSession = create<SessionState>((set) => ({
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  cryptoKey: null,
  locked: false,
  activeProvider: null,
  installEvent: null,
  setOnline: (online) => set({ online }),
  unlock: (cryptoKey) => set({ cryptoKey, locked: false }),
  setLocked: (locked) => set({ locked }),
  setActiveProvider: (activeProvider) => set({ activeProvider }),
  setInstallEvent: (installEvent) => set({ installEvent }),
}));

export type { BeforeInstallPromptEvent };
