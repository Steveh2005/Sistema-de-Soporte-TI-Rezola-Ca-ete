import {
  AccountTreeOutlined,
  ArrowForwardOutlined,
  BadgeOutlined,
  BusinessOutlined,
  LocationOnOutlined,
} from '@mui/icons-material';
import {
  Box,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../../../shared/api/http-client';
import { ErrorState } from '../components/page-state';
import { useOrganizationPermissions } from '../hooks/use-organization-permissions';

const options = [
  {
    title: 'Unidades organizacionales',
    description: 'Define la estructura jerárquica estable de la institución.',
    path: 'unidades',
    icon: <BusinessOutlined />,
    label: 'Estructura institucional',
  },
  {
    title: 'Ubicaciones físicas',
    description: 'Organiza la jerarquía de sedes, edificios y ambientes.',
    path: 'ubicaciones',
    icon: <LocationOnOutlined />,
    label: 'Espacios físicos',
  },
  {
    title: 'Asignaciones de personas',
    description: 'Consulta vigencias e historial organizacional de las personas.',
    path: 'asignaciones',
    icon: <BadgeOutlined />,
    label: 'Vigencia institucional',
  },
  {
    title: 'Funciones institucionales',
    description: 'Administra funciones y encargaturas, separadas de los roles.',
    path: 'funciones',
    icon: <AccountTreeOutlined />,
    label: 'Funciones y encargaturas',
  },
] as const;

export default function OrganizationHomePage(): React.JSX.Element {
  const navigate = useNavigate();
  const permissions = useOrganizationPermissions();

  if (!permissions.consultar) {
    return (
      <ErrorState error={new ApiError(403, 'No tienes permiso para consultar Organización.')} />
    );
  }

  return (
    <Stack spacing={{ xs: 2.5, sm: 3 }} sx={{ maxWidth: 1240, mx: 'auto' }}>
      <Box
        sx={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: 3,
          px: { xs: 2.5, sm: 4 },
          py: { xs: 3, sm: 3.5 },
          color: 'common.white',
          background: 'linear-gradient(120deg, #063E66 0%, #076596 58%, #0B789F 100%)',
          boxShadow: '0 14px 32px rgba(4, 64, 102, 0.18)',
          '&::after': {
            content: '""',
            position: 'absolute',
            width: 260,
            height: 260,
            right: -86,
            top: -150,
            borderRadius: '50%',
            backgroundColor: 'rgba(255,255,255,.10)',
          },
        }}
      >
        <Stack spacing={1} sx={{ position: 'relative', zIndex: 1, maxWidth: 730 }}>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>
            Gestiona todo desde un solo lugar
          </Typography>
          <Typography sx={{ color: 'rgba(255,255,255,.90)', maxWidth: 650 }}>
            Administra la estructura organizacional, los espacios físicos y las asignaciones
            institucionales desde un solo lugar.
          </Typography>
        </Stack>
      </Box>

      <Box>
        <Typography variant="h6" sx={{ fontWeight: 800 }}>
          Módulos disponibles
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Selecciona un módulo para consultar o mantener su información.
        </Typography>
      </Box>

      <Grid container spacing={2.25}>
        {options.map(({ title, description, path, icon, label }) => (
          <Grid key={path} size={{ xs: 12, sm: 6 }}>
            <Card
              variant="outlined"
              sx={{
                height: '100%',
                borderColor: 'rgba(11, 99, 150, .18)',
                boxShadow: '0 2px 8px rgba(9, 53, 82, .035)',
                transition: 'transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  borderColor: 'primary.main',
                  boxShadow: '0 12px 26px rgba(9, 76, 119, .14)',
                },
              }}
            >
              <CardActionArea
                onClick={() => navigate(`/datos-maestros/organizacion/${path}`)}
                sx={{ height: '100%', alignItems: 'stretch' }}
              >
                <CardContent
                  sx={{ p: { xs: 2.25, sm: 2.75 }, '&:last-child': { pb: { xs: 2.25, sm: 2.75 } } }}
                >
                  <Stack spacing={1.5} sx={{ height: '100%' }}>
                    <Stack
                      direction="row"
                      sx={{ alignItems: 'center', justifyContent: 'space-between' }}
                    >
                      <Box
                        sx={{
                          display: 'grid',
                          placeItems: 'center',
                          width: 44,
                          height: 44,
                          borderRadius: 2.5,
                          color: 'primary.main',
                          backgroundColor: 'rgba(11, 100, 153, .10)',
                        }}
                      >
                        {icon}
                      </Box>
                      <ArrowForwardOutlined color="primary" />
                    </Stack>
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
                        {title}
                      </Typography>
                      <Typography color="text.secondary" variant="body2" sx={{ lineHeight: 1.55 }}>
                        {description}
                      </Typography>
                    </Box>
                    <Chip
                      label={label}
                      size="small"
                      variant="outlined"
                      sx={{ alignSelf: 'flex-start', borderColor: 'rgba(11, 100, 153, .26)' }}
                    />
                  </Stack>
                </CardContent>
              </CardActionArea>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Stack>
  );
}
