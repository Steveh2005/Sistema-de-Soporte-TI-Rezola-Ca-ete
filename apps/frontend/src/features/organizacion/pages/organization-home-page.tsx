import {
  AccountTreeOutlined,
  BadgeOutlined,
  BusinessOutlined,
  LocationOnOutlined,
} from '@mui/icons-material';
import { Card, CardActionArea, CardContent, Grid, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../../../shared/api/http-client';
import { ErrorState } from '../components/page-state';
import { useOrganizationPermissions } from '../hooks/use-organization-permissions';

const options = [
  [
    'Unidades organizacionales',
    'Estructura jerárquica estable de la institución.',
    'unidades',
    <BusinessOutlined key="unidad" />,
  ],
  [
    'Ubicaciones físicas',
    'Jerarquía física de sedes y ambientes.',
    'ubicaciones',
    <LocationOnOutlined key="ubicacion" />,
  ],
  [
    'Asignaciones de personas',
    'Vigencia e historial organizacional de Personas.',
    'asignaciones',
    <BadgeOutlined key="asignacion" />,
  ],
  [
    'Funciones institucionales',
    'Funciones y encargaturas, distintas de los roles del sistema.',
    'funciones',
    <AccountTreeOutlined key="funcion" />,
  ],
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
    <Stack spacing={3}>
      <div>
        <Typography variant="h4">Organización</Typography>
        <Typography color="text.secondary">
          Administra la estructura organizacional, física y las asignaciones institucionales.
        </Typography>
      </div>
      <Grid container spacing={2}>
        {options.map(([title, description, path, icon]) => (
          <Grid key={path} size={{ xs: 12, sm: 6 }}>
            <Card variant="outlined" sx={{ height: '100%' }}>
              <CardActionArea
                onClick={() => navigate(`/datos-maestros/organizacion/${path}`)}
                sx={{ height: '100%' }}
              >
                <CardContent>
                  <Stack spacing={1}>
                    {icon}
                    <Typography variant="h6">{title}</Typography>
                    <Typography color="text.secondary">{description}</Typography>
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
