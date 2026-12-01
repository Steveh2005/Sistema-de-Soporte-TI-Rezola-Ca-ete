import {
  ArrowForward,
  AssessmentOutlined,
  DescriptionOutlined,
  Inventory2Outlined,
  SecurityOutlined,
  SupportAgentOutlined,
} from '@mui/icons-material';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useCurrentSession } from '../auth/hooks/use-current-session';
import { formatPersonFullName, normalizePersonName } from '../../shared/text/person-name';
import { horariosApi } from '../horarios/api/horarios-api';

interface ModuleCard {
  title: string;
  description: string;
  icon: React.ReactNode;
  path?: string;
  enabled: boolean;
}

function initialsFor(name: string): string {
  return name
    .split(/\s+/u)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toLocaleUpperCase('es-PE');
}

function fechaActualLima(): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const valores = Object.fromEntries(partes.map((parte) => [parte.type, parte.value]));
  return `${valores.year}-${valores.month}-${valores.day}`;
}

function nombreTurno(codigo: string): string {
  return ({ HN: 'Horario normal', M: 'Mañana', T: 'Tarde', MT: 'Mañana y tarde', N: 'Noche' })[
    codigo
  ] ?? codigo;
}

export function PanelPage(): React.JSX.Element {
  const session = useCurrentSession();
  const navigate = useNavigate();
  const [permissionsOpen, setPermissionsOpen] = useState(false);
  const person = session.data?.persona;
  const fullName = formatPersonFullName(person?.nombres, person?.apellidos);
  const firstNames = normalizePersonName(person?.nombres ?? '');
  const primaryRole = session.data?.roles[0]?.nombre;
  const permissions = session.data?.permisos ?? [];
  const canReadInventory = permissions.includes('inventario.bienes.consultar');
  const canReadReports = permissions.includes('reportes.dashboard.consultar');
  const hoy = fechaActualLima();
  const mesActual = hoy.slice(0, 7);
  const turnosHoy = useQuery({
    queryKey: ['horarios', 'panel', hoy],
    queryFn: () => horariosApi.consultar(mesActual),
    staleTime: 60_000,
  });
  const personalDeTurno = (turnosHoy.data?.personas ?? [])
    .map((persona) => ({
      ...persona,
      turnosDelDia: persona.turnos.filter(
        (turno) => turno.fecha === hoy && turno.codigoTurno !== 'VAC',
      ),
    }))
    .filter((persona) => persona.turnosDelDia.length > 0);

  const cards: ModuleCard[] = [
    {
      title: 'Soporte técnico',
      description: 'Gestiona incidencias y solicitudes de soporte tecnológico.',
      icon: <SupportAgentOutlined />,
      enabled: false,
    },
    {
      title: 'Inventario tecnológico',
      description: 'Administra equipos y asignaciones de inventario institucional.',
      icon: <Inventory2Outlined />,
      path: '/inventario/bienes',
      enabled: canReadInventory,
    },
    {
      title: 'Documentos y firma',
      description: 'Módulo próximamente.',
      icon: <DescriptionOutlined />,
      enabled: false,
    },
    {
      title: 'Reportes',
      description: 'Consulta indicadores operativos derivados del dominio.',
      icon: <AssessmentOutlined />,
      path: '/reportes/dashboard',
      enabled: canReadReports,
    },
  ];

  return (
    <Box>
      <Box
        component="section"
        aria-labelledby="panel-welcome-title"
        sx={{
          position: 'relative',
          minHeight: { xs: 210, sm: 230, lg: 270 },
          display: 'flex',
          alignItems: 'center',
          overflow: 'hidden',
          color: 'common.white',
          px: { xs: 2.5, sm: 4, lg: 6 },
          py: { xs: 3.5, sm: 4 },
          background: 'linear-gradient(118deg, #063B5B 0%, #075985 46%, #032A4B 100%)',
          '&::before': {
            content: '""',
            position: 'absolute',
            width: 420,
            height: 420,
            border: '1px solid rgba(126,211,244,.16)',
            borderRadius: '50%',
            right: '12%',
            top: '34%',
          },
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            opacity: 0.16,
            backgroundImage: 'radial-gradient(circle, #72CEF2 1.5px, transparent 1.5px)',
            backgroundSize: '18px 18px',
            backgroundPosition: 'calc(100% - 42px) 30px',
            backgroundRepeat: 'no-repeat',
          },
        }}
      >
        <Box sx={{ position: 'relative', zIndex: 2 }}>
          <Box sx={{ width: 42, height: 4, borderRadius: 4, bgcolor: '#E51B3E', mb: 2 }} />
          <Typography sx={{ fontSize: { xs: '.95rem', sm: '1.05rem' }, letterSpacing: '.04em' }}>
            HOLA,
          </Typography>
          <Typography
            id="panel-welcome-title"
            component="h1"
            sx={{
              mt: 0.25,
              fontSize: { xs: '2.1rem', sm: '2.7rem', lg: '3.25rem' },
              lineHeight: 1.08,
              fontWeight: 700,
              letterSpacing: '-.025em',
            }}
          >
            {firstNames}
          </Typography>
          <Typography sx={{ mt: 1, color: 'rgba(255,255,255,.82)', fontSize: { sm: '1.1rem' } }}>
            Este es tu espacio de trabajo institucional.
          </Typography>
        </Box>
        <Box
          component="img"
          src="/branding/mascota-soporte-ti-hero.png"
          alt=""
          aria-hidden="true"
          sx={{
            position: 'absolute',
            zIndex: 1,
            display: { xs: 'none', md: 'block' },
            left: { md: '48%', lg: '31%', xl: '25%' },
            right: 'auto',
            bottom: 0,
            height: { md: 215, lg: 245, xl: 258 },
            width: 'auto',
            maxWidth: '25%',
            objectFit: 'contain',
            objectPosition: 'bottom center',
            filter: 'drop-shadow(0 14px 16px rgba(1, 28, 48, .34))',
            pointerEvents: 'none',
          }}
        />
      </Box>

      <Stack spacing={2.5} sx={{ p: { xs: 2, sm: 3, lg: 4 } }}>
        <Paper
          component="section"
          aria-labelledby="current-session-title"
          variant="outlined"
          sx={(theme) => ({
            p: { xs: 2.5, sm: 3 },
            borderRadius: theme.custom.radius.lg,
            borderColor: 'rgba(7,89,133,.16)',
            boxShadow: '0 10px 28px rgba(7,52,82,.07)',
          })}
        >
          <Typography id="current-session-title" variant="h6" sx={{ color: '#04184B' }}>
            Sesión actual
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.25 }}>
            Tu información de acceso y permisos en el sistema.
          </Typography>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            divider={<Divider orientation="vertical" flexItem />}
            sx={{ mt: 2.5, gap: { xs: 2, md: 3 }, alignItems: { md: 'center' } }}
          >
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flex: '1 1 36%' }}>
              <Avatar sx={{ width: 70, height: 70, bgcolor: '#075985', fontSize: 24 }}>
                {initialsFor(fullName)}
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700, color: '#04184B' }}>{fullName}</Typography>
                <Typography color="text.secondary" variant="body2">
                  Cuenta: {session.data?.nombreUsuario}
                </Typography>
              </Box>
            </Stack>
            <Box sx={{ flex: '1 1 28%' }}>
              {primaryRole ? (
                <Chip
                  icon={<SecurityOutlined />}
                  label={`Rol: ${primaryRole}`}
                  sx={{ color: '#064B9D', bgcolor: '#E6F2FC', fontWeight: 600 }}
                />
              ) : (
                <Typography color="text.secondary">Sin rol asignado</Typography>
              )}
            </Box>
            <Box sx={{ flex: '1 1 24%' }}>
              <Button
                variant="text"
                endIcon={<ArrowForward />}
                onClick={() => setPermissionsOpen(true)}
                disabled={permissions.length === 0}
                sx={{ fontWeight: 700 }}
              >
                Ver {permissions.length} {permissions.length === 1 ? 'permiso' : 'permisos'}
              </Button>
            </Box>
          </Stack>
        </Paper>

        <Paper
          component="section"
          aria-labelledby="personal-turno-title"
          variant="outlined"
          sx={{
            p: { xs: 2.5, sm: 3 },
            minHeight: 210,
            borderRadius: 1.5,
            borderColor: 'rgba(7,89,133,.16)',
            boxShadow: '0 9px 24px rgba(7,52,82,.06)',
          }}
        >
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <Box>
              <Typography id="personal-turno-title" variant="h6" sx={{ color: '#04184B', fontWeight: 700 }}>
                Personal de turno de hoy
              </Typography>
              <Typography color="text.secondary" variant="body2" sx={{ mt: 0.35 }}>
                Informática · {hoy.split('-').reverse().join('/')}
              </Typography>
            </Box>
            <Chip label={personalDeTurno.length} color="primary" size="small" />
          </Stack>
          {turnosHoy.isLoading ? (
            <Typography color="text.secondary" sx={{ mt: 3 }}>Consultando horario…</Typography>
          ) : turnosHoy.isError ? (
            <Typography color="error" sx={{ mt: 3 }}>No se pudo consultar el horario.</Typography>
          ) : personalDeTurno.length === 0 ? (
            <Typography color="text.secondary" sx={{ mt: 3 }}>
              No hay personal de Informática con turno registrado para hoy.
            </Typography>
          ) : (
            <Stack spacing={1.25} sx={{ mt: 2.25 }}>
              {personalDeTurno.map((persona) => (
                <Stack
                  key={persona.horarioMensualPersonaId}
                  direction="row"
                  sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
                >
                  <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0 }}>
                    <Avatar sx={{ width: 34, height: 34, bgcolor: '#E6F2FC', color: '#075985', fontSize: 13 }}>
                      {initialsFor(persona.nombre)}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 700 }} noWrap>{persona.nombre}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {persona.regimen} · {persona.turnosDelDia.map((turno) => nombreTurno(turno.codigoTurno)).join(' · ')}
                      </Typography>
                    </Box>
                  </Stack>
                  <Stack spacing={0.25} sx={{ alignItems: 'flex-end' }}>
                    {persona.turnosDelDia.map((turno) => (
                      <Typography
                        key={`${turno.fecha}-${turno.codigoTurno}-${turno.horaInicio ?? ''}`}
                        variant="body2"
                        sx={{ fontWeight: 700, whiteSpace: 'nowrap', color: '#075985' }}
                      >
                        {turno.horaInicio && turno.horaFin
                          ? `${nombreTurno(turno.codigoTurno)}: ${turno.horaInicio} – ${turno.horaFin}`
                          : `${nombreTurno(turno.codigoTurno)}: Turno asignado`}
                      </Typography>
                    ))}
                  </Stack>
                </Stack>
              ))}
            </Stack>
          )}
        </Paper>

        <Box
          component="section"
          aria-label="Accesos a módulos"
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              sm: 'repeat(2, minmax(0, 1fr))',
              xl: 'repeat(4, minmax(0, 1fr))',
            },
            gap: 2,
          }}
        >
          {cards.map((card) => (
            <Paper
              key={card.title}
              component="article"
              variant="outlined"
              sx={(theme) => ({
                p: 3,
                minHeight: 282,
                borderRadius: theme.custom.radius.lg,
                borderColor: 'rgba(7,89,133,.16)',
                boxShadow: '0 9px 24px rgba(7,52,82,.07)',
                display: 'flex',
                opacity: card.enabled ? 1 : 0.82,
                transition: 'transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease',
                ...(card.enabled && {
                  '&:hover': {
                    transform: 'translateY(-3px)',
                    boxShadow: '0 14px 30px rgba(7,52,82,.12)',
                    borderColor: 'primary.light',
                  },
                }),
              })}
            >
              <Stack sx={{ width: '100%' }}>
                <Box
                  sx={{
                    width: 56,
                    height: 56,
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: 2,
                    bgcolor: '#E9F4FC',
                    color: '#075985',
                    '& svg': { fontSize: 32 },
                  }}
                >
                  {card.icon}
                </Box>
                <Box sx={{ width: 36, height: 4, borderRadius: 4, bgcolor: '#E51B3E', mt: 1.5 }} />
                <Typography variant="h6" sx={{ mt: 1.5, color: '#04184B' }}>
                  {card.title}
                </Typography>
                <Typography color="text.secondary" sx={{ mt: 0.75, lineHeight: 1.55 }}>
                  {card.description}
                </Typography>
                <Box sx={{ mt: 'auto', pt: 3 }}>
                  <Button
                    variant="text"
                    endIcon={<ArrowForward />}
                    disabled={!card.enabled}
                    onClick={() => card.path && navigate(card.path)}
                    sx={{ px: 0, fontWeight: 700 }}
                  >
                    {card.enabled ? 'Ir al módulo' : 'Próximamente'}
                  </Button>
                </Box>
              </Stack>
            </Paper>
          ))}
        </Box>
      </Stack>

      <Dialog
        open={permissionsOpen}
        onClose={() => setPermissionsOpen(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="permissions-dialog-title"
      >
        <DialogTitle id="permissions-dialog-title">Permisos de la sesión</DialogTitle>
        <DialogContent dividers>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Permisos efectivos entregados por el sistema para la cuenta{' '}
            {session.data?.nombreUsuario}.
          </Typography>
          <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
            {permissions.map((permission) => (
              <Chip key={permission} label={permission} variant="outlined" />
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPermissionsOpen(false)}>Cerrar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
