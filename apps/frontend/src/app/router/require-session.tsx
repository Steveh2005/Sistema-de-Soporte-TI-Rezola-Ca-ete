import { CircularProgress } from '@mui/material';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useCurrentSession } from '../../features/auth/hooks/use-current-session';

export function RequireSession(): React.JSX.Element {
  const session = useCurrentSession();
  const location = useLocation();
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
  return <Outlet />;
}
