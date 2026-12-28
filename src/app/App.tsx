import { RouterProvider } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { router } from './router';
import { ThemeController } from './ThemeController';
import { LockScreen } from './LockScreen';
import { Toaster } from '@/components/Toaster';
import { ConfirmHost } from '@/components/Confirm';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { UpdatePrompt } from '@/pwa/UpdatePrompt';
import { Onboarding } from '@/features/onboarding/Onboarding';
import { db } from '@/db/db';
import { Tour } from '@/features/tour/Tour';
import { CardMenu } from '@/features/cardmenu/CardMenu';
import { ProgressWatcher } from '@/features/progress/ProgressWatcher';
import { useSync } from '@/sync/useSync';
import { useReducedMotion } from './hooks';
import { useSession } from './sessionStore';
import { AccessGate, useAccessAllowed } from './AccessGate';

export function App() {
  const reduce = useReducedMotion();
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduce);
  }, [reduce]);
  const allowed = useAccessAllowed();
  const settings = useLiveQuery(() => db.settings.get('main'), []);
  useSync();

  // Clés chiffrées (y compris reçues d'un autre appareil) : le code est demandé.
  const encrypted = !!settings?.encryption;
  useEffect(() => {
    if (encrypted && !useSession.getState().cryptoKey) useSession.getState().setLocked(true);
  }, [encrypted]);

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion={reduce ? 'always' : 'never'}>
        <ThemeController />
        {settings === undefined ? null : !allowed ? (
          <AccessGate />
        ) : settings.onboardingDone ? (
          <>
            <RouterProvider router={router} />
            <ProgressWatcher />
            <CardMenu />
            <Tour />
          </>
        ) : (
          <Onboarding />
        )}
        <Toaster />
        <ConfirmHost />
        <LockScreen />
        <UpdatePrompt />
      </MotionConfig>
    </ErrorBoundary>
  );
}
