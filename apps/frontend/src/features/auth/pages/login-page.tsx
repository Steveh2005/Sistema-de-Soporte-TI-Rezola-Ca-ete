import { Box, Stack, Typography } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../../../shared/api/http-client';
import { login, refreshCsrf } from '../api/auth-api';
import { authQueryKeys } from '../api/auth-query-keys';
import { LoginForm } from '../components/login-form';
import type { LoginFormValues } from '../schemas/login.schema';

export function LoginPage(): React.JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [csrfReady, setCsrfReady] = useState(false);
  const [csrfError, setCsrfError] = useState<string | null>(null);

  const prepareCsrf = () => {
    setCsrfReady(false);
    setCsrfError(null);
    void refreshCsrf()
      .then(() => setCsrfReady(true))
      .catch(() => setCsrfError('No fue posible preparar el inicio de sesión.'));
  };

  useEffect(() => {
    void refreshCsrf()
      .then(() => setCsrfReady(true))
      .catch(() => setCsrfError('No fue posible preparar el inicio de sesión.'));
  }, []);

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: async (session) => {
      queryClient.setQueryData(authQueryKeys.current, session);
      const requested = (location.state as { from?: unknown } | null)?.from;
      await navigate(
        typeof requested === 'string' && requested.startsWith('/') ? requested : '/panel',
        {
          replace: true,
        },
      );
    },
  });
  const error =
    csrfError ??
    (mutation.error instanceof ApiError
      ? mutation.error.status === 401
        ? 'Usuario o contraseña incorrectos.'
        : mutation.error.message
      : mutation.isError
        ? 'No fue posible iniciar sesión.'
        : null);

  return (
    <Box
      component="main"
      sx={{
        minHeight: '100dvh',
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 58fr) minmax(420px, 42fr)' },
        overflow: { md: 'hidden' },
        backgroundColor: '#031A29',
      }}
    >
      <Box
        data-testid="login-hero"
        sx={{
          position: 'relative',
          display: { xs: 'none', md: 'flex' },
          minHeight: '100dvh',
          alignItems: 'flex-end',
          overflow: 'hidden',
          backgroundImage: `linear-gradient(180deg, rgba(4,38,58,.3) 0%, rgba(3,33,50,.5) 48%, rgba(2,24,37,.94) 100%), url('/branding/hospital-rezola-exterior.png')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center center',
          color: 'common.white',
          p: { md: 5, lg: 7, xl: 8 },
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(90deg, rgba(3,30,46,.12), rgba(2,24,37,.22))',
            pointerEvents: 'none',
          },
        }}
      >
        <Stack
          spacing={{ md: 2, lg: 2.5 }}
          sx={{ position: 'relative', zIndex: 1, maxWidth: 650, pb: { md: 1, lg: 2 } }}
        >
          <Box
            component="img"
            src="/branding/hospital-rezola-circular-transparent.png"
            alt="Escudo del Hospital Regional de Cañete – Rezola"
            sx={{
              width: { md: 92, lg: 116 },
              height: { md: 92, lg: 116 },
              objectFit: 'contain',
              filter: 'drop-shadow(0 6px 14px rgba(0,0,0,.24))',
            }}
          />
          <Typography
            variant="overline"
            sx={{
              letterSpacing: '.19em',
              color: 'rgba(255,255,255,.9)',
              fontSize: { md: '.68rem', lg: '.75rem' },
              fontWeight: 600,
            }}
          >
            Unidad de Estadística e Informática
          </Typography>
          <Typography component="p" variant="h3">
            Tecnología al servicio de una atención hospitalaria eficiente
          </Typography>
          <Typography
            sx={{
              color: 'rgba(255,255,255,.78)',
              maxWidth: 560,
              fontSize: { md: '1rem', lg: '1.08rem' },
              lineHeight: 1.6,
            }}
          >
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
          minHeight: '100dvh',
          px: { xs: 2.5, sm: 6, md: 5, lg: 8 },
          py: { xs: 4, sm: 6, md: 4 },
          overflow: 'hidden auto',
          color: 'common.white',
          backgroundImage: {
            xs: `linear-gradient(180deg, rgba(3,29,45,.82), rgba(2,21,34,.96)), url('/branding/hospital-rezola-exterior.png')`,
            md: 'none',
          },
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          '&::before': {
            content: '""',
            position: 'absolute',
            inset: '-28px',
            display: { xs: 'none', md: 'block' },
            backgroundImage: `linear-gradient(135deg, rgba(4,37,56,.84), rgba(2,24,38,.94)), url('/branding/hospital-rezola-exterior.png')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            filter: 'blur(15px)',
            transform: 'scale(1.08)',
          },
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(circle at 52% 68%, rgba(8,86,91,.2), transparent 45%), linear-gradient(180deg, rgba(1,20,32,.08), rgba(1,17,28,.28))',
            pointerEvents: 'none',
          },
        }}
      >
        <Stack
          spacing={{ xs: 3, sm: 3.5 }}
          sx={{
            position: 'relative',
            zIndex: 1,
            width: '100%',
            maxWidth: 540,
            mx: 'auto',
            p: { xs: 2.5, sm: 4, lg: 4.5 },
            borderRadius: { xs: 3, sm: 4 },
            bgcolor: 'rgba(3, 35, 53, .68)',
            border: '1px solid rgba(255,255,255,.16)',
            boxShadow: '0 24px 55px rgba(0,0,0,.26)',
            backdropFilter: 'blur(18px)',
          }}
        >
          <Stack
            direction="row"
            spacing={2}
            sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center' }}
          >
            <Box
              component="img"
              src="/branding/hospital-rezola-circular-transparent.png"
              alt="Escudo del Hospital Regional de Cañete – Rezola"
              sx={{
                width: { xs: 64, sm: 76 },
                height: { xs: 64, sm: 76 },
                objectFit: 'contain',
                flexShrink: 0,
                filter: 'drop-shadow(0 4px 10px rgba(0,0,0,.24))',
              }}
            />
            <Box>
              <Typography
                variant="overline"
                sx={{ letterSpacing: '.14em', color: 'rgba(255,255,255,.8)', lineHeight: 1.45 }}
              >
                Unidad de Estadística e Informática
              </Typography>
              <Typography sx={{ mt: 0.25, fontWeight: 700, lineHeight: 1.25 }}>
                Hospital Regional de Cañete – Rezola
              </Typography>
            </Box>
          </Stack>

          <Box>
            <Box
              aria-hidden="true"
              sx={{ width: 44, height: 4, borderRadius: 4, bgcolor: '#D11F3D', mb: 2.5 }}
            />
            <Typography
              variant="overline"
              sx={{
                color: 'rgba(255,255,255,.78)',
                letterSpacing: '.045em',
                fontWeight: 600,
              }}
            >
              Hospital Regional de Cañete – Rezola
            </Typography>
            <Typography
              component="h1"
              sx={{
                mt: 1,
                fontSize: { xs: '2.25rem', sm: '2.65rem', lg: '3rem' },
                fontWeight: 700,
                lineHeight: 1.1,
                letterSpacing: '-.025em',
              }}
            >
              Bienvenido
            </Typography>
            <Typography
              sx={{
                mt: 1.5,
                color: 'rgba(255,255,255,.72)',
                lineHeight: 1.55,
                fontSize: { xs: '.98rem', sm: '1.08rem' },
                maxWidth: 500,
              }}
            >
              Ingresa al Sistema Web de Soporte TI.
            </Typography>
          </Box>

          <LoginForm
            disabled={!csrfReady || mutation.isPending}
            loading={mutation.isPending}
            error={error}
            onRetryPreparation={csrfError ? prepareCsrf : undefined}
            onSubmit={(values: LoginFormValues) => mutation.mutate(values)}
          />

          <Box sx={{ textAlign: 'center', pt: { xs: 0.5, sm: 1 } }}>
            <Box
              component="img"
              src="/branding/gobierno-regional-hospital-rezola-transparent.png"
              alt="Gobierno Regional de Lima – Hospital Rezola Cañete"
              sx={{
                width: 'min(100%, 270px)',
                height: { xs: 54, sm: 66 },
                objectFit: 'contain',
                filter: 'drop-shadow(0 3px 8px rgba(0,0,0,.2))',
              }}
            />
          </Box>
        </Stack>
      </Box>
    </Box>
  );
}
