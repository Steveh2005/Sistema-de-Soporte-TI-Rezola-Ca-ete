import { Add, ArrowBack, Edit } from '@mui/icons-material';
import {
  Alert,
  Box,
  Breadcrumbs,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../../../shared/api/http-client';
import { soporteApi } from '../api/soporte-api';
import { soporteKeys } from '../api/soporte-query-keys';
import { IncidenceFormDialog } from '../components/incidence-form-dialog';
import { ErrorState, LoadingState } from '../components/page-state';
import { UpdateUnitDialog } from '../components/update-unit-dialog';
import { useSupportPermissions } from '../hooks/use-support-permissions';
import type { ActualizarUnidadSolicitudInput, CrearIncidenciaInput } from '../types/soporte';
import { isConcurrencyConflict, supportErrorMessage } from '../utils/errors';

function formatInstant(value: string): string {
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  }).format(new Date(value));
}

function DetailField({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
        {label}
      </Typography>
      <Box sx={{ mt: 0.25 }}>{value}</Box>
    </Box>
  );
}

function severityColor(value: string): 'error' | 'warning' | 'info' | 'default' {
  if (value === 'ALTA' || value === 'CRITICA') return 'error';
  if (value === 'MEDIA') return 'warning';
  if (value === 'BAJA') return 'info';
  return 'default';
}

export default function RequestDetailPage(): React.JSX.Element {
  const { solicitudId: routeId } = useParams();
  const solicitudId = Number(routeId);
  const validId = Number.isInteger(solicitudId) && solicitudId > 0;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const permissions = useSupportPermissions();
  const [updatingUnit, setUpdatingUnit] = useState(false);
  const [addingIncidence, setAddingIncidence] = useState(false);
  const [concurrencyNotice, setConcurrencyNotice] = useState(false);

  const request = useQuery({
    queryKey: soporteKeys.solicitud(validId ? solicitudId : 0),
    queryFn: ({ signal }) => soporteApi.solicitud(solicitudId, signal),
    enabled: permissions.solicitudesConsultar && validId,
  });

  const refreshRequest = async () => {
    await queryClient.invalidateQueries({ queryKey: soporteKeys.solicitud(solicitudId) });
    await queryClient.invalidateQueries({ queryKey: ['soporte', 'solicitudes'] });
  };
  const updateUnit = useMutation({
    mutationFn: (input: ActualizarUnidadSolicitudInput) =>
      soporteApi.actualizarUnidad(solicitudId, input),
    onSuccess: async () => {
      setUpdatingUnit(false);
      setConcurrencyNotice(false);
      await refreshRequest();
    },
    onError: async (error) => {
      if (isConcurrencyConflict(error)) {
        setConcurrencyNotice(true);
        await refreshRequest();
      }
    },
  });
  const addIncidence = useMutation({
    mutationFn: (input: CrearIncidenciaInput) => soporteApi.agregarIncidencia(solicitudId, input),
    onSuccess: async () => {
      setAddingIncidence(false);
      setConcurrencyNotice(false);
      await refreshRequest();
    },
    onError: async (error) => {
      if (isConcurrencyConflict(error)) {
        setConcurrencyNotice(true);
        await refreshRequest();
      }
    },
  });

  if (!permissions.solicitudesConsultar) {
    return (
      <ErrorState error={new ApiError(403, 'No tienes permiso para consultar Solicitudes.')} />
    );
  }
  if (!validId) return <ErrorState error={new ApiError(404, 'La Solicitud no existe.')} />;
  if (request.isLoading) return <LoadingState />;
  if (request.isError)
    return <ErrorState error={request.error} onRetry={() => void request.refetch()} />;
  if (!request.data) return <ErrorState error={new ApiError(404, 'La Solicitud no existe.')} />;

  const detail = request.data;
  return (
    <Stack spacing={2.25}>
      <Box>
        <Breadcrumbs aria-label="Ruta de navegación" sx={{ mb: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Soporte Técnico
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Solicitudes
          </Typography>
          <Typography variant="body2">Detalle</Typography>
        </Breadcrumbs>
        <Button startIcon={<ArrowBack />} onClick={() => void navigate('/soporte/solicitudes')}>
          Volver al listado
        </Button>
      </Box>

      {concurrencyNotice ? (
        <Alert severity="warning">
          La Solicitud fue modificada por otro usuario. Se actualizaron los datos antes de permitir
          un nuevo intento.
        </Alert>
      ) : null}

      <Card variant="outlined">
        <CardContent>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ justifyContent: 'space-between', alignItems: { sm: 'flex-start' } }}
          >
            <Box>
              <Typography variant="h5" sx={{ color: 'primary.dark', fontWeight: 800 }}>
                {detail.asunto}
              </Typography>
              <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
                Recibida el {formatInstant(detail.fechaRecepcion)}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
              {permissions.solicitudesActualizar ? (
                <Button
                  variant="outlined"
                  startIcon={<Edit />}
                  onClick={() => setUpdatingUnit(true)}
                >
                  Actualizar Unidad
                </Button>
              ) : null}
              {permissions.incidenciasCrear ? (
                <Button
                  variant="contained"
                  startIcon={<Add />}
                  onClick={() => setAddingIncidence(true)}
                >
                  Agregar Incidencia
                </Button>
              ) : null}
            </Stack>
          </Stack>
          <Divider sx={{ my: 2 }} />
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
              gap: 2,
            }}
          >
            <DetailField
              label="Unidad solicitante"
              value={<Typography>{detail.unidadSolicitante.nombre}</Typography>}
            />
            <DetailField
              label="Persona solicitante"
              value={
                <Typography>
                  {detail.personaSolicitanteId
                    ? `Persona #${detail.personaSolicitanteId}`
                    : 'No identificada'}
                </Typography>
              }
            />
            <DetailField
              label="Remitente recibido"
              value={<Typography>{detail.remitenteSnapshot ?? '—'}</Typography>}
            />
            <DetailField
              label="Referencias externas"
              value={<Typography>{detail.referenciasExternas ?? '—'}</Typography>}
            />
          </Box>
          <Box sx={{ mt: 2 }}>
            <DetailField
              label="Descripción"
              value={<Typography sx={{ whiteSpace: 'pre-wrap' }}>{detail.descripcion}</Typography>}
            />
          </Box>
          {detail.observaciones ? (
            <Box sx={{ mt: 2 }}>
              <DetailField
                label="Observaciones"
                value={<Typography>{detail.observaciones}</Typography>}
              />
            </Box>
          ) : null}
        </CardContent>
      </Card>

      <Box>
        <Typography variant="h6" sx={{ fontWeight: 800, mb: 1.25 }}>
          Incidencias ({detail.cantidadIncidencias})
        </Typography>
        <Stack spacing={1.25}>
          {detail.incidencias.map((incidence) => (
            <Card key={incidence.incidenciaId} variant="outlined">
              <CardContent>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={2}
                  sx={{ justifyContent: 'space-between' }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 800 }}>
                      {incidence.codigo} · {incidence.clasificacion.nombre}
                    </Typography>
                    <Typography variant="body2" sx={{ mt: 0.75 }}>
                      {incidence.problema}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {incidence.referenciaOriginalBien ??
                        (incidence.bienTecnologicoId
                          ? `Bien #${incidence.bienTecnologicoId}`
                          : 'Sin Bien identificado')}
                    </Typography>
                  </Box>
                  <Stack
                    direction="row"
                    spacing={0.75}
                    sx={{ alignItems: 'flex-start', flexWrap: 'wrap' }}
                  >
                    {incidence.estadoActual ? (
                      <Chip
                        size="small"
                        label={incidence.estadoActual.replaceAll('_', ' ')}
                        variant="outlined"
                      />
                    ) : null}
                    {incidence.prioridadActual ? (
                      <Chip
                        size="small"
                        label={`Prioridad ${incidence.prioridadActual}`}
                        color={severityColor(incidence.prioridadActual)}
                      />
                    ) : null}
                    <Chip size="small" label={`Impacto ${incidence.impacto}`} variant="outlined" />
                    <Chip
                      size="small"
                      label={`Severidad ${incidence.severidad}`}
                      variant="outlined"
                    />
                  </Stack>
                  {permissions.incidenciasConsultar ? (
                    <Button
                      size="small"
                      sx={{ mt: 1 }}
                      onClick={() =>
                        void navigate(`/soporte/incidencias/${incidence.incidenciaId}`)
                      }
                    >
                      Ver detalle
                    </Button>
                  ) : null}
                </Stack>
              </CardContent>
            </Card>
          ))}
        </Stack>
      </Box>

      <UpdateUnitDialog
        key={`unit-${detail.version}`}
        open={updatingUnit}
        currentUnitId={detail.unidadSolicitante.unidadId}
        version={detail.version}
        pending={updateUnit.isPending}
        error={supportErrorMessage(updateUnit.error)}
        onClose={() => {
          updateUnit.reset();
          setUpdatingUnit(false);
        }}
        onSubmit={(input) => updateUnit.mutate(input)}
      />
      <IncidenceFormDialog
        open={addingIncidence}
        pending={addIncidence.isPending}
        error={supportErrorMessage(addIncidence.error)}
        onClose={() => {
          addIncidence.reset();
          setAddingIncidence(false);
        }}
        onSubmit={(input) => addIncidence.mutate(input)}
      />
    </Stack>
  );
}
