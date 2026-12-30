import { lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { Layout } from './Layout';
import { HomePage } from '@/features/home/HomePage';
import { PremiumRoute } from '@/features/premium/Paywall';

// Pages chargées à la demande : l'app démarre plus vite, surtout sur les petits téléphones.
const UseItPage = lazy(() =>
  import('@/features/useit/UseItPage').then((m) => ({ default: m.UseItPage })),
);
const StatsPage = lazy(() =>
  import('@/features/stats/StatsPage').then((m) => ({ default: m.StatsPage })),
);
const ContestPage = lazy(() =>
  import('@/features/contest/ContestPage').then((m) => ({ default: m.ContestPage })),
);
const GeneratePage = lazy(() =>
  import('@/features/generate/GeneratePage').then((m) => ({ default: m.GeneratePage })),
);
const AddPage = lazy(() => import('@/features/add/AddPage').then((m) => ({ default: m.AddPage })));
const ImportPage = lazy(() =>
  import('@/features/import/ImportPage').then((m) => ({ default: m.ImportPage })),
);
const GuidePage = lazy(() =>
  import('@/features/guide/GuidePage').then((m) => ({ default: m.GuidePage })),
);
const CollectionPage = lazy(() =>
  import('@/features/collection/CollectionPage').then((m) => ({ default: m.CollectionPage })),
);
const ReviewPage = lazy(() =>
  import('@/features/review/ReviewPage').then((m) => ({ default: m.ReviewPage })),
);
const GamePage = lazy(() =>
  import('@/features/game/GamePage').then((m) => ({ default: m.GamePage })),
);
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const VideoPage = lazy(() =>
  import('@/features/video/VideoPage').then((m) => ({ default: m.VideoPage })),
);
const OralPage = lazy(() =>
  import('@/features/oral/OralPage').then((m) => ({ default: m.OralPage })),
);
const AdminPage = lazy(() =>
  import('@/features/admin/AdminPage').then((m) => ({ default: m.AdminPage })),
);
const LevelTestPage = lazy(() =>
  import('@/features/levelTest/LevelTestPage').then((m) => ({ default: m.LevelTestPage })),
);
const ChallengePage = lazy(() =>
  import('@/features/challenge/ChallengePage').then((m) => ({ default: m.ChallengePage })),
);

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      {
        path: 'generer',
        element: (
          <PremiumRoute what="Générer des cartes avec l’IA">
            <GeneratePage />
          </PremiumRoute>
        ),
      },
      {
        path: 'ajouter',
        element: (
          <PremiumRoute what="Ajouter tes propres cartes">
            <AddPage />
          </PremiumRoute>
        ),
      },
      {
        path: 'ajouter/:id',
        element: (
          <PremiumRoute what="Modifier tes cartes">
            <AddPage />
          </PremiumRoute>
        ),
      },
      {
        path: 'importer',
        element: (
          <PremiumRoute what="Importer des cartes">
            <ImportPage />
          </PremiumRoute>
        ),
      },
      { path: 'collection', element: <CollectionPage /> },
      { path: 'reviser', element: <ReviewPage /> },
      { path: 'jouer', element: <GamePage /> },
      { path: 'defi/:code', element: <ChallengePage /> },
      { path: 'parametres', element: <SettingsPage /> },
      { path: 'test-niveau', element: <LevelTestPage /> },
      { path: 'concours', element: <ContestPage /> },
      { path: 'guide', element: <GuidePage /> },
      { path: 'statistiques', element: <StatsPage /> },
      {
        path: 'utilise-le',
        element: (
          <PremiumRoute what="Utilise-le">
            <UseItPage />
          </PremiumRoute>
        ),
      },
      {
        path: 'utilise-le/:id',
        element: (
          <PremiumRoute what="Utilise-le">
            <UseItPage />
          </PremiumRoute>
        ),
      },
      { path: 'admin', element: <AdminPage /> },
      {
        path: 'video',
        element: (
          <PremiumRoute what="Créer des cartes depuis une vidéo">
            <VideoPage />
          </PremiumRoute>
        ),
      },
      {
        path: 'oral',
        element: (
          <PremiumRoute what="Les exercices oraux">
            <OralPage />
          </PremiumRoute>
        ),
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
