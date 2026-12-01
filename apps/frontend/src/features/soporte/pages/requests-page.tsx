import { Add, Search } from '@mui/icons-material';
import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  MenuItem,
  Pagination,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../../../shared/api/http-client';
import { toIsoWithZone } from '../../../shared/dates/institutional-time';
import { organizacionApi } from '../../organizacion/api/organizacion-api';
import { soporteApi } from '../api/soporte-api';
import { soporteKeys } from '../api/soporte-query-keys';
import { EmptyState, ErrorState, LoadingState } from '../components/page-state';
import { RequestFormDialog } from '../components/request-form-dialog';
import { useSupportPermissions } from '../hooks/use-support-permissions';
import type { CrearSolicitudInput } from '../types/soporte';

const PAGE_SIZES = [10, 25, 50, 100] as const;

function validPage(value: string | null): number {
  const parsed = Number(value ?? 1);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

function validPageSize(value: string | null): (typeof PAGE_SIZES)[number] {
  const parsed = Number(value ?? 25);
  return PAGE_SIZES.includes(parsed as (typeof PAGE_SIZES)[number])
    ? (parsed as (typeof PAGE_SIZES)[number])
    : 25;
}

function formatInstant(value: string): string {
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  }).format(new Date(value));
}

export default function RequestsPage(): React.JSX.Element {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const permissions = useSupportPermissions();
  const page = validPage(params.get('page'));
  const pageSize = validPageSize(params.get('pageSize'));
  const unitId = params.get('unidadId') ? Number(params.get('unidadId')) : undefined;
  const from = params.get('desde') ?? '';
  const to = params.get('hasta') ?? '';
  const [draftUnitId, setDraftUnitId] = useState(unitId ? String(unitId) : '');
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);
  const [creating, setCreating] = useState(false);

  const units = useQuery({
    queryKey: ['soporte', 'filters', 'unidades'],
    queryFn: ({ signal }) => organizacionApi.unidades(1, 100, undefined, signal),
    enabled: permissions.solicitudesConsultar,
    staleTime: 60_000,
  });
  const requests = useQuery({
    queryKey: soporteKeys.solicitudes(
      page,
      pageSize,
      unitId,
      from ? toIsoWithZone(`${from}T00:00`) : undefined,
      to ? toIsoWithZone(`${to}T23:59`) : undefined,
    ),
    queryFn: ({ signal }) =>
      soporteApi.solicitudes(
        page,
        pageSize,
        {
          ...(unitId ? { unidadSolicitanteId: unitId } : {}),
          ...(from ? { fechaRecepcionDesde: toIsoWithZone(`${from}T00:00`) } : {}),
          ...(to ? { fechaRecepcionHasta: toIsoWithZone(`${to}T23:59`) } : {}),
        },
        signal,
      ),
    enabled: permissions.solicitudesConsultar,
  });
  const create = useMutation({
    mutationFn: (input: CrearSolicitudInput) => soporteApi.crearSolicitud(input),
    onSuccess: async (result) => {
      setCreating(false);
      await queryClient.invalidateQueries({ queryKey: soporteKeys.all });
      await navigate(`/soporte/solicitudes/${result.solicitudId}`);
    },
  });

  if (!permissions.solicitudesConsultar) {
    return (
      <ErrorState error={new ApiError(403, 'No tienes permiso para consultar Solicitudes.')} />
    );
  }

  const updateParams = (nextPage = 1, nextPageSize = pageSize) => {
    setParams({
      page: String(nextPage),
      pageSize: String(nextPageSize),
      ...(draftUnitId ? { unidadId: draftUnitId } : {}),
      ...(draftFrom ? { desde: draftFrom } : {}),
      ...(draftTo ? { hasta: draftTo } : {}),
    });
  };

  return (
    <Stack spacing={2.25}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ gap: 2, justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Box>
          <Typography variant="h4">Solicitudes de soporte</Typography>
          <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
            Consulta las Solicitudes recibidas y sus Incidencias asociadas.
          </Typography>
        </Box>
        {permissions.crearSolicitud ? (
          <Button variant="contained" startIcon={<Add />} onClick={() => setCreating(true)}>
            Reportar incidencia
          </Button>
        ) : null}
      </Stack>

      <Stack
        component="form"
        direction={{ xs: 'column', md: 'row' }}
        spacing={1}
        onSubmit={(event) => {
          event.preventDefault();
          updateParams();
        }}
      >
        <TextField
          select
          label="Unidad solicitante"
          value={draftUnitId}
          onChange={(event) => setDraftUnitId(event.target.value)}
          sx={{ minWidth: 240 }}
        >
          <MenuItem value="">Todas</MenuItem>
          {(units.data?.items ?? [])
            .filter((unit) => unit.estado === 'ACTIVA')
            .map((unit) => (
              <MenuItem key={unit.unidadId} value={String(unit.unidadId)}>
                {unit.nombreOficial}
              </MenuItem>
            ))}
        </TextField>
        <TextField
          type="date"
          label="Desde"
          value={draftFrom}
          onChange={(event) => setDraftFrom(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          type="date"
          label="Hasta"
          value={draftTo}
          onChange={(event) => setDraftTo(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <Button type="submit" variant="outlined" startIcon={<Search />}>
          Filtrar
        </Button>
      </Stack>

      {requests.isLoading ? (
        <LoadingState />
      ) : requests.isError ? (
        <ErrorState error={requests.error} onRetry={() => void requests.refetch()} />
      ) : !requests.data?.items.length ? (
        <EmptyState message="No se encontraron Solicitudes con los filtros seleccionados." />
      ) : (
        <Stack spacing={1}>
          {requests.data.items.map((request) => (
            <Card key={request.solicitudId} variant="outlined">
              <CardActionArea
                onClick={() => void navigate(`/soporte/solicitudes/${request.solicitudId}`)}
              >
                <CardContent>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={2}
                    sx={{ justifyContent: 'space-between' }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 800 }}>{request.asunto}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {request.unidadSolicitante.nombre} · {formatInstant(request.fechaRecepcion)}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.75 }}>
                        {request.descripcion}
                      </Typography>
                    </Box>
                    <Chip
                      label={`${request.cantidadIncidencias} Incidencia${request.cantidadIncidencias === 1 ? '' : 's'}`}
                      color="primary"
                      variant="outlined"
                      sx={{ alignSelf: 'flex-start' }}
                    />
                  </Stack>
                </CardContent>
              </CardActionArea>
            </Card>
          ))}
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ alignItems: 'center', justifyContent: 'space-between' }}
          >
            <TextField
              select
              size="small"
              label="Por página"
              value={pageSize}
              onChange={(event) =>
                updateParams(1, Number(event.target.value) as (typeof PAGE_SIZES)[number])
              }
              sx={{ width: 130 }}
            >
              {PAGE_SIZES.map((size) => (
                <MenuItem key={size} value={size}>
                  {size}
                </MenuItem>
              ))}
            </TextField>
            <Pagination
              page={page}
              count={Math.max(1, requests.data.pagination.totalPages)}
              onChange={(_, value) => updateParams(value)}
            />
          </Stack>
        </Stack>
      )}

      <RequestFormDialog
        open={creating}
        pending={create.isPending}
        error={create.error instanceof Error ? create.error.message : undefined}
        onClose={() => {
          create.reset();
          setCreating(false);
        }}
        onSubmit={(input) => create.mutate(input)}
      />
    </Stack>
  );
}
