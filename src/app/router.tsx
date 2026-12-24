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

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'generer', element: <GeneratePage /> },
      { path: 'ajouter', element: <AddPage /> },
      { path: 'ajouter/:id', element: <AddPage /> },
      { path: 'importer', element: <ImportPage /> },
      { path: 'collection', element: <CollectionPage /> },
      { path: 'reviser', element: <ReviewPage /> },
      { path: 'jouer', element: <GamePage /> },
      { path: 'parametres', element: <SettingsPage /> },
      { path: 'concours', element: <ContestPage /> },
      { path: 'guide', element: <GuidePage /> },
      { path: 'statistiques', element: <StatsPage /> },
      { path: 'utilise-le', element: <UseItPage /> },
      { path: 'utilise-le/:id', element: <UseItPage /> },
      { path: 'admin', element: <AdminPage /> },
      { path: 'video', element: <VideoPage /> },
      { path: 'oral', element: <OralPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
