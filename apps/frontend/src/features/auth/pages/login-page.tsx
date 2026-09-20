import { Box, Container, Paper, Stack, Typography } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../../../shared/api/http-client';
import { login, refreshCsrf } from '../api/auth-api';
import { authQueryKeys } from '../api/auth-query-keys';
import { LoginForm } from '../components/login-form';
import type { LoginFormValues } from '../schemas/login.schema';

export function LoginPage(): React.JSX.Element {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [csrfReady, setCsrfReady] = useState(false);
  const [csrfError, setCsrfError] = useState<string | null>(null);

  useEffect(() => {
    void refreshCsrf()
      .then(() => setCsrfReady(true))
      .catch(() => setCsrfError('No fue posible preparar el inicio de sesión.'));
  }, []);

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: async (session) => {
      queryClient.setQueryData(authQueryKeys.current, session);
      await navigate('/panel', { replace: true });
    },
  });
  const error =
    csrfError ??
    (mutation.error instanceof ApiError
      ? mutation.error.message
      : mutation.isError
        ? 'Error.'
        : null);

  return (
    <Container maxWidth="sm">
      <Box sx={{ py: 6 }}>
        <Paper variant="outlined" sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack spacing={3}>
            <Box
              aria-label="Área reservada para logo institucional"
              sx={{ minHeight: 72, border: '1px dashed', borderColor: 'divider', borderRadius: 1 }}
            />
            <div>
              <Typography variant="overline">Hospital Regional de Cañete - Rezola</Typography>
              <Typography component="h1" variant="h5">
                Sistema Web de Gestión de Soporte e Inventario Tecnológico
              </Typography>
            </div>
            <LoginForm
              disabled={!csrfReady || mutation.isPending}
              error={error}
              onSubmit={(values: LoginFormValues) => mutation.mutate(values)}
            />
          </Stack>
        </Paper>
      </Box>
    </Container>
  );
}
