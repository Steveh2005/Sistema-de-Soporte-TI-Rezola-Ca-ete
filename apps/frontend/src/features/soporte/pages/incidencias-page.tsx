import { Search, Visibility } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { soporteApi } from '../api/soporte-api';
import { soporteKeys } from '../api/soporte-query-keys';
import { ErrorState, LoadingState } from '../components/page-state';
import { IncidenceStatusChip } from '../components/incidence-status-chip';
import { useSupportPermissions } from '../hooks/use-support-permissions';

export default function IncidenciasPage(): React.JSX.Element {
  const navigate = useNavigate();
  const permissions = useSupportPermissions();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const incidencias = useQuery({
    queryKey: [...soporteKeys.incidencias(), query],
    queryFn: ({ signal }) => soporteApi.incidencias(1, 25, query || undefined, signal),
    enabled: permissions.incidenciasConsultar,
  });

  if (!permissions.incidenciasConsultar) {
    return <ErrorState error={new Error('No tienes permiso para consultar Incidencias.')} />;
  }
  if (incidencias.isLoading) return <LoadingState />;
  if (incidencias.isError || !incidencias.data) {
    return <ErrorState error={incidencias.error ?? new Error('No se pudieron cargar las Incidencias.')} onRetry={() => void incidencias.refetch()} />;
  }

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h4" sx={{ fontWeight: 800, color: '#04184B' }}>Incidencias</Typography>
        <Typography color="text.secondary">Consulta y seguimiento de las incidencias registradas por los usuarios.</Typography>
      </Box>
      <Card variant="outlined" sx={{ borderRadius: 3 }}>
        <CardContent>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField
              fullWidth
              label="Buscar incidencia"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') setQuery(search.trim()); }}
              placeholder="Código, problema o referencia"
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search /></InputAdornment> } }}
            />
            <Button variant="contained" onClick={() => setQuery(search.trim())}>Buscar</Button>
          </Stack>
        </CardContent>
      </Card>
      {incidencias.data.items.length === 0 ? (
        <Alert severity="info">No se encontraron incidencias con los filtros seleccionados.</Alert>
      ) : (
        <Card variant="outlined" sx={{ borderRadius: 3 }}>
          {incidencias.data.items.map((item) => (
            <Box key={item.incidenciaId} sx={{ p: 2, borderBottom: '1px solid rgba(7,89,133,.12)', '&:last-child': { borderBottom: 0 } }}>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ alignItems: { md: 'center' }, justifyContent: 'space-between' }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 800 }}>{item.codigo}</Typography>
                  <Typography noWrap color="text.secondary">{item.problema}</Typography>
                  <Typography variant="caption" color="text.secondary">Solicitud #{item.solicitudId} · {item.clasificacion.nombre}</Typography>
                </Box>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <IncidenceStatusChip estado={item.estadoActual} />
                  <Chip size="small" color="warning" label={`Prioridad ${item.prioridadActual ?? '—'}`} />
                  <Button size="small" startIcon={<Visibility />} onClick={() => void navigate(`/soporte/incidencias/${item.incidenciaId}`)}>Ver detalle</Button>
                </Stack>
              </Stack>
            </Box>
          ))}
        </Card>
      )}
    </Stack>
  );
}
