/* eslint-disable react-refresh/only-export-components -- route-level lazy elements intentionally coexist with the router declaration. */
import { lazy, Suspense } from 'react';
import { CircularProgress } from '@mui/material';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AuthenticatedShell } from '../layout/authenticated-shell';
import { LoginPage } from '../../features/auth/pages/login-page';
import { HealthPage } from '../../features/health/health-page';
import { RequireSession } from './require-session';
import ChangePasswordPage from '../../features/auth/pages/change-password-page';

const OrganizationHomePage = lazy(
  () => import('../../features/organizacion/pages/organization-home-page'),
);
const CatalogPage = lazy(() => import('../../features/organizacion/pages/catalog-page'));
const BienesPage = lazy(() => import('../../features/inventario/pages/bienes-page'));
const BienDetailPage = lazy(() => import('../../features/inventario/pages/bien-detail-page'));
const RedIpPage = lazy(() => import('../../features/red/pages/red-ip-page'));
const RequestsPage = lazy(() => import('../../features/soporte/pages/requests-page'));
const RequestDetailPage = lazy(() => import('../../features/soporte/pages/request-detail-page'));
const IncidenceDetailPage = lazy(
  () => import('../../features/soporte/pages/incidence-detail-page'),
);
const IncidenciasPage = lazy(
  () => import('../../features/soporte/pages/incidencias-page'),
);
const PriorityPoliciesPage = lazy(
  () => import('../../features/soporte/pages/priority-policies-page'),
);
const ComponentesPage = lazy(() => import('../../features/stock/pages/componentes-page'));
const AtencionesTecnicasPage = lazy(
  () => import('../../features/atencion-tecnica/pages/atenciones-tecnicas-page'),
);
const DashboardPage = lazy(() => import('../../features/reportes/pages/dashboard-page'));
const SoftwarePage = lazy(() => import('../../features/software/pages/software-page'));
const ActasEntregaPage = lazy(
  () => import('../../features/actas-entrega/pages/actas-entrega-page'),
);
const UsuariosPage = lazy(() => import('../../features/administracion/pages/usuarios-page'));
const FichasPedidoPage = lazy(
  () => import('../../features/fichas-pedido/pages/fichas-pedido-page'),
);
const FichaSoporteDetailPage = lazy(
  () => import('../../features/fichas-pedido/pages/ficha-soporte-detail-page'),
);
const FichasSoportePage = lazy(
  () => import('../../features/fichas-pedido/pages/fichas-soporte-page'),
);
const FichasBajaPage = lazy(() => import('../../features/fichas-pedido/pages/fichas-baja-page'));
const AprobacionFichasPage = lazy(() => import('../../features/fichas-pedido/pages/aprobacion-fichas-page'));
const EvaluacionPreviewPage = import.meta.env.DEV
  ? lazy(() => import('../../features/atencion-tecnica/preview/evaluacion-preview-page'))
  : null;
const HorarioPreviewPage = import.meta.env.DEV
  ? lazy(() => import('../../features/horarios/preview/horario-preview-page'))
  : null;
const HorarioPage = lazy(() => import('../../features/horarios/preview/horario-preview-page'));
const FichasUeiPreviewPage = import.meta.env.DEV
  ? lazy(() => import('../../features/documentos/preview/fichas-uei-preview-page'))
  : null;
const deferred = (element: React.ReactNode) => (
  <Suspense fallback={<CircularProgress aria-label="Cargando sección" />}>{element}</Suspense>
);

export const router = createBrowserRouter([
  ...(EvaluacionPreviewPage
    ? [{ path: '/vista-previa/ficha-baja', element: deferred(<EvaluacionPreviewPage />) }]
    : []),
  ...(HorarioPreviewPage
    ? [{ path: '/vista-previa/horario-uei', element: deferred(<HorarioPreviewPage />) }]
    : []),
  ...(FichasUeiPreviewPage
    ? [{ path: '/vista-previa/fichas-uei', element: deferred(<FichasUeiPreviewPage />) }]
    : []),
  { path: '/', element: <Navigate to="/panel" replace /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/estado-tecnico', element: <HealthPage /> },
  {
    element: <RequireSession />,
    children: [
      {
        element: <AuthenticatedShell />,
        children: [
          { path: '/panel', element: deferred(<DashboardPage />) },
          { path: '/cambio-password', element: <ChangePasswordPage /> },
          { path: '/horario', element: deferred(<HorarioPage />) },
          { path: '/soporte/solicitudes', element: deferred(<RequestsPage />) },
          { path: '/soporte/incidencias', element: deferred(<IncidenciasPage />) },
          {
            path: '/soporte/solicitudes/:solicitudId',
            element: deferred(<RequestDetailPage />),
          },
          {
            path: '/soporte/incidencias/:incidenciaId',
            element: deferred(<IncidenceDetailPage />),
          },
          { path: '/soporte/politicas-prioridad', element: deferred(<PriorityPoliciesPage />) },
          { path: '/inventario/bienes', element: deferred(<BienesPage />) },
          { path: '/inventario/bienes/:bienId', element: deferred(<BienDetailPage />) },
          { path: '/inventario/componentes-accesorios', element: deferred(<ComponentesPage />) },
          { path: '/soporte/atenciones-tecnicas', element: deferred(<AtencionesTecnicasPage />) },
          { path: '/reportes', element: <Navigate to="/reportes/dashboard" replace /> },
          { path: '/reportes/dashboard', element: deferred(<DashboardPage />) },
          { path: '/inventario/software-licencias', element: deferred(<SoftwarePage />) },
          { path: '/documentos-y-firma/actas-entrega', element: deferred(<ActasEntregaPage />) },
          { path: '/inventario/red-ip', element: deferred(<RedIpPage />) },
          { path: '/administracion/usuarios', element: deferred(<UsuariosPage />) },
          { path: '/documentos-y-firma/fichas-pedido', element: deferred(<FichasPedidoPage />) },
          { path: '/administracion/aprobacion-fichas', element: deferred(<AprobacionFichasPage />) },
          {
            path: '/documentos-y-firma/fichas-soporte/:fichaSoporteId',
            element: deferred(<FichaSoporteDetailPage />),
          },
          { path: '/documentos-y-firma/fichas-soporte', element: deferred(<FichasSoportePage />) },
          { path: '/documentos-y-firma/fichas-baja', element: deferred(<FichasBajaPage />) },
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
            path: '/datos-maestros/organizacion/personas',
            element: <Navigate to="/administracion/usuarios" replace />,
          },
          {
            path: '/datos-maestros/organizacion/asignaciones',
            element: <Navigate to="/administracion/usuarios" replace />,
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
