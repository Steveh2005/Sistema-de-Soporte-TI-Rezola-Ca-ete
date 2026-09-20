import { Alert, Box, CircularProgress, Container, Paper, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { httpGet } from '../../shared/api/http-client';

interface ReadyResponse {
  status: 'ready';
}

export function HealthPage(): React.JSX.Element {
  const health = useQuery({
    queryKey: ['technical-health'],
    queryFn: ({ signal }) => httpGet<ReadyResponse>('/health/ready', signal),
  });

  return (
    <Container maxWidth="sm">
      <Box sx={{ py: 8 }}>
        <Paper variant="outlined" sx={{ p: 4 }}>
          <Stack spacing={3}>
            <div>
              <Typography component="h1" variant="h5">
                Sistema de Gestión de Soporte e Inventario Tecnológico
              </Typography>
              <Typography color="text.secondary">Estado técnico temporal del scaffold</Typography>
            </div>
            {health.isPending && <CircularProgress aria-label="Consultando backend" />}
            {health.isError && (
              <Alert severity="error">El frontend no pudo comunicarse con el backend.</Alert>
            )}
            {health.data && (
              <Alert severity="success">Backend disponible: {health.data.status}</Alert>
            )}
          </Stack>
        </Paper>
      </Box>
    </Container>
  );
}
