import { createBrowserRouter, Navigate } from 'react-router-dom';
import { HealthPage } from '../../features/health/health-page';

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/estado-tecnico" replace /> },
  { path: '/estado-tecnico', element: <HealthPage /> },
]);
