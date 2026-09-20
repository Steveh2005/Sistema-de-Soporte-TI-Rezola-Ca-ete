import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AuthenticatedShell } from '../layout/authenticated-shell';
import { LoginPage } from '../../features/auth/pages/login-page';
import { HealthPage } from '../../features/health/health-page';
import { PanelPage } from '../../features/panel/panel-page';
import { RequireSession } from './require-session';

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/panel" replace /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/estado-tecnico', element: <HealthPage /> },
  {
    element: <RequireSession />,
    children: [
      { element: <AuthenticatedShell />, children: [{ path: '/panel', element: <PanelPage /> }] },
    ],
  },
]);
