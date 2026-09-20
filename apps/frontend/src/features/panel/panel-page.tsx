import {
  ConstructionOutlined,
  DescriptionOutlined,
  Inventory2Outlined,
  SupportAgentOutlined,
} from '@mui/icons-material';
import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import { useCurrentSession } from '../auth/hooks/use-current-session';

export function PanelPage(): React.JSX.Element {
  const session = useCurrentSession();
  const cards = [
    {
      title: 'Soporte técnico',
      description: 'Módulo próximamente',
      icon: <SupportAgentOutlined />,
    },
    {
      title: 'Inventario tecnológico',
      description: 'Módulo próximamente',
      icon: <Inventory2Outlined />,
    },
    {
      title: 'Documentos y firma',
      description: 'Módulo próximamente',
      icon: <DescriptionOutlined />,
    },
    { title: 'Reportes', description: 'Módulo próximamente', icon: <ConstructionOutlined /> },
  ];

  return (
    <Stack spacing={3}>
      <Box>
        <Typography component="h1" variant="h4">
          Hola, {session.data?.persona.nombres}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
          Este es tu espacio de trabajo institucional.
        </Typography>
      </Box>
      <Paper
        variant="outlined"
        sx={(theme) => ({
          p: { xs: 2.5, sm: 3 },
          borderRadius: theme.custom.radius.lg,
          background: 'linear-gradient(135deg, rgba(255,255,255,.92), rgba(234,241,246,.86))',
          boxShadow: theme.custom.shadows.raised,
        })}
      >
        <Stack spacing={1.5}>
          <Typography variant="h6">Sesión actual</Typography>
          <Typography>
            {session.data?.persona.nombres} {session.data?.persona.apellidos}
          </Typography>
          <Typography color="text.secondary">Cuenta: {session.data?.nombreUsuario}</Typography>
          <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
            {session.data?.roles.map((role) => (
              <Chip key={role.codigo} color="primary" label={`Rol: ${role.nombre}`} />
            ))}
            {session.data?.permisos.map((permission) => (
              <Chip key={permission} variant="outlined" label={`Permiso: ${permission}`} />
            ))}
          </Stack>
        </Stack>
      </Paper>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', xl: 'repeat(4, 1fr)' },
          gap: 2.5,
        }}
      >
        {cards.map((card) => (
          <Paper
            key={card.title}
            variant="outlined"
            sx={(theme) => ({
              p: 3,
              minHeight: 180,
              borderRadius: theme.custom.radius.lg,
              boxShadow: theme.custom.shadows.raised,
              display: 'flex',
              alignItems: 'stretch',
              transition: 'transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease',
              '&:hover': {
                transform: 'translateY(-2px)',
                boxShadow: '0 12px 26px rgba(22,35,45,.11)',
                borderColor: 'primary.light',
              },
            })}
          >
            <Stack spacing={2} sx={{ width: '100%', justifyContent: 'center' }}>
              <Box sx={{ color: 'primary.main', '& svg': { fontSize: 34 } }}>{card.icon}</Box>
              <Typography variant="h6">{card.title}</Typography>
              <Typography color="text.secondary">{card.description}</Typography>
            </Stack>
          </Paper>
        ))}
      </Box>
    </Stack>
  );
}
