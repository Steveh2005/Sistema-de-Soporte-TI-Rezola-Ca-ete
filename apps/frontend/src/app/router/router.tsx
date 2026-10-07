/* eslint-disable react-refresh/only-export-components -- route-level lazy elements intentionally coexist with the router declaration. */
import { lazy, Suspense } from 'react';
import { CircularProgress } from '@mui/material';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AuthenticatedShell } from '../layout/authenticated-shell';
import { LoginPage } from '../../features/auth/pages/login-page';
import { HealthPage } from '../../features/health/health-page';
import { PanelPage } from '../../features/panel/panel-page';
import { RequireSession } from './require-session';

const OrganizationHomePage = lazy(
  () => import('../../features/organizacion/pages/organization-home-page'),
);
const CatalogPage = lazy(() => import('../../features/organizacion/pages/catalog-page'));
const PersonAssignmentsPage = lazy(
  () => import('../../features/organizacion/pages/person-assignments-page'),
);
const BienesPage = lazy(() => import('../../features/inventario/pages/bienes-page'));
const BienDetailPage = lazy(() => import('../../features/inventario/pages/bien-detail-page'));
const RequestsPage = lazy(() => import('../../features/soporte/pages/requests-page'));
const RequestDetailPage = lazy(() => import('../../features/soporte/pages/request-detail-page'));
const deferred = (element: React.ReactNode) => (
  <Suspense fallback={<CircularProgress aria-label="Cargando sección" />}>{element}</Suspense>
);

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/panel" replace /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/estado-tecnico', element: <HealthPage /> },
  {
    element: <RequireSession />,
    children: [
      {
        element: <AuthenticatedShell />,
        children: [
          { path: '/panel', element: <PanelPage /> },
          { path: '/soporte/solicitudes', element: deferred(<RequestsPage />) },
          {
            path: '/soporte/solicitudes/:solicitudId',
            element: deferred(<RequestDetailPage />),
          },
          { path: '/inventario/bienes', element: deferred(<BienesPage />) },
          { path: '/inventario/bienes/:bienId', element: deferred(<BienDetailPage />) },
          { path: '/datos-maestros/organizacion', element: deferred(<OrganizationHomePage />) },
          {
            path: '/datos-maestros/organizacion/unidades',
            element: deferred(<CatalogPage kind="unidad" />),
          },
          {
            path: '/datos-maestros/organizacion/ubicaciones',
            element: deferred(<CatalogPage kind="ubicacion" />),
          },
          {
            path: '/datos-maestros/organizacion/asignaciones',
            element: deferred(<PersonAssignmentsPage />),
          },
          {
            path: '/datos-maestros/organizacion/funciones',
            element: deferred(<CatalogPage kind="funcion" />),
          },
        ],
      },
    ],
  },
]);
