import { StrictMode } from 'react';
import { z } from 'zod';
import { createRoot } from 'react-dom/client';
import '@/styles/index.css';
import { App } from '@/app/App';
import { initNetworkAndInstall } from '@/pwa/network';
import { getSettings } from '@/db/repo';
import { initAuth } from '@/sync/authStore';

// La politique de sécurité (CSP) interdit l'évaluation de code : Zod n'en a pas besoin.
z.config({ jitless: true });

initNetworkAndInstall();
initAuth();
// Crée les réglages par défaut au premier lancement (l'app attend qu'ils existent).
getSettings().catch(() => undefined);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
