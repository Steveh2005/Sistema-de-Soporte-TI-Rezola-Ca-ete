import { Alert, Box, CircularProgress, Typography } from '@mui/material';
import { ApiError } from '../../../shared/api/http-client';

export function LoadingState(): React.JSX.Element {
  return (
    <Box role="status" aria-live="polite" sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
      <CircularProgress aria-label="Cargando" />
    </Box>
  );
}
export function ErrorState({ error }: { error: unknown }): React.JSX.Element {
  const forbidden = error instanceof ApiError && error.status === 403;
  return (
    <Alert severity={forbidden ? 'warning' : 'error'}>
      {forbidden ? 'No tienes acceso a esta sección.' : 'No fue posible cargar la información.'}
    </Alert>
  );
}
export function EmptyState({
  message,
  action,
}: {
  message: string;
  action?: React.ReactNode;
}): React.JSX.Element {
  return (
    <Box sx={{ py: 6, textAlign: 'center', display: 'grid', justifyItems: 'center', gap: 2 }}>
      <Typography color="text.secondary">{message}</Typography>
      {action}
    </Box>
  );
}
