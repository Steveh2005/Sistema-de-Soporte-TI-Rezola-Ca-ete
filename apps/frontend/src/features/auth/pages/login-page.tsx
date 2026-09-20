import { Box, Paper, Stack, Typography } from '@mui/material';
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
    <Box
      component="main"
      sx={{
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '58% 42%' },
      }}
    >
      <Box
        data-testid="login-hero"
        sx={{
          position: 'relative',
          display: { xs: 'none', sm: 'flex' },
          minHeight: { sm: 260, md: '100vh' },
          alignItems: 'flex-end',
          overflow: 'hidden',
          backgroundImage: `linear-gradient(135deg, rgba(6,70,99,.90), rgba(7,89,133,.56)), url('/branding/hospital-rezola-exterior.png')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          color: 'common.white',
          p: { sm: 4, lg: 7 },
        }}
      >
        <Stack spacing={2.5} sx={{ position: 'relative', maxWidth: 620 }}>
          <Box
            component="img"
            src="/branding/hospital-rezola-circular-transparent.png"
            alt="Hospital Rezola"
            sx={{
              width: 112,
              height: 112,
              objectFit: 'contain',
              filter: 'drop-shadow(0 5px 10px rgba(0,0,0,.16))',
            }}
          />
          <Typography
            variant="overline"
            sx={{ letterSpacing: '.18em', color: 'rgba(255,255,255,.82)' }}
          >
            Unidad de Estadística e Informática
          </Typography>
          <Typography component="p" variant="h3">
            Tecnología al servicio de una atención hospitalaria eficiente
          </Typography>
          <Typography sx={{ color: 'rgba(255,255,255,.82)', maxWidth: 520 }}>
            Gestión institucional de soporte e inventario tecnológico.
          </Typography>
        </Stack>
      </Box>
      <Box
        sx={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          px: { xs: 2, sm: 5 },
          py: { xs: 3, sm: 5 },
          background: {
            xs: 'linear-gradient(160deg, #EAF1F6 0%, #F3F7FA 62%)',
            md: 'background.default',
          },
        }}
      >
        <Paper
          elevation={0}
          sx={(theme) => ({
            width: '100%',
            maxWidth: 480,
            p: { xs: 3, sm: 4.25 },
            borderRadius: theme.custom.radius.xl,
            backgroundColor: 'rgba(255,255,255,.82)',
            backdropFilter: 'blur(18px)',
            border: '1px solid rgba(255,255,255,.92)',
            boxShadow: '0 16px 38px rgba(7,89,133,.14)',
          })}
        >
          <Stack spacing={3}>
            <Box
              component="img"
              src="/branding/hospital-rezola-circular-transparent.png"
              alt="Logo del Hospital Rezola"
              sx={{
                display: { sm: 'none' },
                width: 84,
                height: 84,
                objectFit: 'contain',
                mx: 'auto',
                filter: 'drop-shadow(0 3px 7px rgba(7,89,133,.14))',
              }}
            />
            <Box>
              <Box
                sx={(theme) => ({
                  width: 44,
                  height: 4,
                  borderRadius: 4,
                  bgcolor: theme.custom.accentRed,
                  mb: 2,
                })}
              />
              <Typography variant="overline" color="primary.dark">
                Hospital Regional de Cañete – Rezola
              </Typography>
              <Typography component="h1" variant="h4" sx={{ mt: 0.5 }}>
                Bienvenido
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 1, lineHeight: 1.55, fontWeight: 500 }}>
                Ingresa al Sistema Web de Gestión de Soporte e Inventario Tecnológico.
              </Typography>
            </Box>
            <LoginForm
              disabled={!csrfReady || mutation.isPending}
              loading={mutation.isPending}
              error={error}
              onSubmit={(values: LoginFormValues) => mutation.mutate(values)}
            />
            <Box
              sx={{ pt: 2, borderTop: '1px solid', borderColor: 'divider', textAlign: 'center' }}
            >
              <Box
                component="img"
                src="/branding/gobierno-regional-hospital-rezola.png"
                alt="Gobierno Regional de Lima – Hospital Rezola Cañete"
                sx={{ width: 'min(100%, 250px)', height: 62, objectFit: 'contain', opacity: 0.78 }}
              />
            </Box>
          </Stack>
        </Paper>
      </Box>
    </Box>
  );
}
