import { UseItPage } from '@/features/useit/UseItPage';
import { StatsPage } from '@/features/stats/StatsPage';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { Layout } from './Layout';
import { ContestPage } from '@/features/contest/ContestPage';
import { HomePage } from '@/features/home/HomePage';
import { GeneratePage } from '@/features/generate/GeneratePage';
import { AddPage } from '@/features/add/AddPage';
import { ImportPage } from '@/features/import/ImportPage';
import { GuidePage } from '@/features/guide/GuidePage';
import { CollectionPage } from '@/features/collection/CollectionPage';
import { ReviewPage } from '@/features/review/ReviewPage';
import { GamePage } from '@/features/game/GamePage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { VideoPage } from '@/features/video/VideoPage';
import { OralPage } from '@/features/oral/OralPage';
import { AdminPage } from '@/features/admin/AdminPage';
import { PremiumRoute } from '@/features/premium/Paywall';
import { LevelTestPage } from '@/features/levelTest/LevelTestPage';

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
