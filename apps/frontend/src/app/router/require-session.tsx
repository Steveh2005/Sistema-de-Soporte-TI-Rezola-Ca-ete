/* eslint-disable react-hooks/set-state-in-effect -- Sincroniza CSRF con la sesión externa. */
import { Alert, CircularProgress } from '@mui/material';
import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { refreshCsrf } from '../../features/auth/api/auth-api';
import { useCurrentSession } from '../../features/auth/hooks/use-current-session';

export function RequireSession(): React.JSX.Element {
  const session = useCurrentSession();
  const location = useLocation();
  const [csrfState, setCsrfState] = useState<'pending' | 'ready' | 'error'>('pending');

  useEffect(() => {
    if (session.isPending || session.isError) return;
    let active = true;
    setCsrfState('pending');
    void refreshCsrf().then(
      () => {
        if (active) setCsrfState('ready');
      },
      () => {
        if (active) setCsrfState('error');
      },
    );
    return () => {
      active = false;
    };
  }, [session.isError, session.isPending]);
  if (session.isPending) return <CircularProgress aria-label="Restaurando sesión" />;
  if (session.isError) {
    return (
      <Navigate
        to="/login"
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
        replace
      />
    );
  }
  if (csrfState === 'pending') return <CircularProgress aria-label="Preparando sesión segura" />;
  if (csrfState === 'error') {
    return (
      <Alert severity="error">No se pudo preparar la sesión segura. Recargue la página.</Alert>
    );
  }
  if (session.data?.debeCambiarPassword && location.pathname !== '/cambio-password') {
    return <Navigate to="/cambio-password" replace />;
  }
  if (!session.data?.debeCambiarPassword && location.pathname === '/cambio-password') {
    return <Navigate to="/panel" replace />;
  }
  return <Outlet />;
}
