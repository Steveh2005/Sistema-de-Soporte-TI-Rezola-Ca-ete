import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { ApiError } from '../../../shared/api/http-client';

export function LoadingState(): React.JSX.Element {
  return (
    <Box role="status" aria-live="polite" sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
      <CircularProgress aria-label="Cargando" />
    </Box>
  );
}

export function ErrorState({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}): React.JSX.Element {
  const status = error instanceof ApiError ? error.status : undefined;
  const message =
    status === 403
      ? 'No tienes acceso a esta sección.'
      : status === 404
        ? 'El Bien tecnológico solicitado no existe.'
        : 'No fue posible cargar la información.';
  return (
    <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
      <Alert severity={status === 403 || status === 404 ? 'warning' : 'error'}>{message}</Alert>
      {onRetry && status !== 403 && status !== 404 ? (
        <Button variant="outlined" onClick={onRetry}>
          Reintentar
        </Button>
      ) : null}
    </Stack>
  );
}

export function EmptyState({ message }: { message: string }): React.JSX.Element {
  return (
    <Box sx={{ py: 6, textAlign: 'center' }}>
      <Typography color="text.secondary">{message}</Typography>
    </Box>
  );
}
