import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowBack, Edit } from '@mui/icons-material';
import {
  Alert,
  Box,
  Breadcrumbs,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { z } from 'zod';
import { ApiError } from '../../../shared/api/http-client';
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import { soporteApi } from '../api/soporte-api';
import { soporteKeys } from '../api/soporte-query-keys';
import { fichasPedidoApi } from '../../fichas-pedido/api/fichas-pedido-api';
import { SupportAssetSelector } from '../components/support-selectors';
import { IncidenceStatusChip } from '../components/incidence-status-chip';
import { ErrorState, LoadingState } from '../components/page-state';
import { useSupportPermissions } from '../hooks/use-support-permissions';
import { isConcurrencyConflict, supportErrorMessage } from '../utils/errors';

const estados = [
  'REGISTRADA',
  'EN_ATENCION',
  'EN_ESPERA',
  'RESUELTA',
  'CERRADA',
  'ANULADA',
] as const;
const prioridades = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'] as const;
const impactoSchema = z.object({
  impacto: z.enum(['BAJO', 'MEDIO', 'ALTO']),
  severidad: z.enum(['BAJA', 'MEDIA', 'ALTA']),
});
const estadoSchema = z
  .object({
    nuevoEstado: z.enum(estados),
    motivo: z.string().trim().max(1000),
    observaciones: z.string().trim().max(1000),
  })
  .superRefine((v, ctx) => {
    if (v.nuevoEstado === 'ANULADA' && !v.motivo)
      ctx.addIssue({
        code: 'custom',
        path: ['motivo'],
        message: 'El motivo es obligatorio para anular.',
      });
  });
const prioridadSchema = z.object({
  prioridad: z.enum(prioridades),
  motivo: z.string().trim().min(1, 'El motivo es obligatorio.').max(1000),
});
const text = (value: string | null | undefined) => value?.trim() || null;
const format = (value: string) =>
  new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  }).format(new Date(value));

export default function IncidenceDetailPage(): React.JSX.Element {
  const id = Number(useParams().incidenciaId);
  const validId = Number.isInteger(id) && id > 0;
  const navigate = useNavigate();
  const client = useQueryClient();
  const permissions = useSupportPermissions();
  const [finishOpen, setFinishOpen] = useState(false);
  const puedeConsultarFichas =
    useCurrentSession().data?.permisos.includes('soporte.fichas.pedido.consultar') ?? false;
  const incidence = useQuery({
    queryKey: soporteKeys.incidencia(validId ? id : 0),
    queryFn: ({ signal }) => soporteApi.incidencia(id, signal),
    enabled: validId && permissions.incidenciasConsultar,
  });
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: soporteKeys.incidencias() }),
      client.invalidateQueries({ queryKey: soporteKeys.incidencia(id) }),
      client.invalidateQueries({
        queryKey: soporteKeys.solicitud(incidence.data?.solicitudId ?? 0),
      }),
    ]);
  const impact = useMutation({
    mutationFn: (v: z.infer<typeof impactoSchema>) =>
      soporteApi.actualizarImpactoSeveridad(id, { ...v, version: incidence.data!.version }),
    onSuccess: refresh,
  });
  const asset = useMutation({
    mutationFn: (bienTecnologicoId: number | null) =>
      soporteApi.identificarBien(id, { bienTecnologicoId, version: incidence.data!.version }),
    onSuccess: refresh,
  });
  const changeState = useMutation({
    mutationFn: (v: z.infer<typeof estadoSchema>) =>
      soporteApi.cambiarEstado(id, {
        ...v,
        motivo: text(v.motivo),
        observaciones: text(v.observaciones),
        secuenciaEstadoEsperada: incidence.data!.secuenciaEstadoActual ?? 0,
      }),
    onSuccess: refresh,
  });
  const fichasVinculadas = useQuery({
    queryKey: ['fichas-pedido', 'incidencia', id],
    queryFn: ({ signal }) => fichasPedidoApi.listar(1, 25, { incidenciaId: id }, signal),
    enabled: validId && puedeConsultarFichas,
  });
  const adjust = useMutation({
    mutationFn: (v: z.infer<typeof prioridadSchema>) =>
      soporteApi.ajustarPrioridad(id, {
        ...v,
        secuenciaPrioridadEsperada: incidence.data!.secuenciaPrioridadActual ?? 0,
      }),
    onSuccess: refresh,
  });
  const error = [impact.error, asset.error, changeState.error, adjust.error].find(Boolean);
  if (!permissions.incidenciasConsultar)
    return (
      <ErrorState error={new ApiError(403, 'No tienes permiso para consultar Incidencias.')} />
    );
  if (!validId) return <ErrorState error={new ApiError(404, 'La Incidencia no existe.')} />;
  if (incidence.isLoading) return <LoadingState />;
  if (incidence.isError || !incidence.data)
    return (
      <ErrorState
        error={incidence.error ?? new ApiError(404, 'La Incidencia no existe.')}
        onRetry={() => void incidence.refetch()}
      />
    );
  const data = incidence.data;
  const terminal = data.estadoActual === 'CERRADA' || data.estadoActual === 'ANULADA';
  const puedeTomarTicket =
    permissions.incidenciasCambiarEstado &&
    data.estadoActual === 'REGISTRADA' &&
    Boolean(data.secuenciaEstadoActual);
  const puedeFinalizarAtencion =
    permissions.incidenciasCambiarEstado &&
    (data.estadoActual === 'EN_ATENCION' || data.estadoActual === 'RESUELTA') &&
    Boolean(data.secuenciaEstadoActual);
  const fichaVinculada = fichasVinculadas.data?.items[0];
  return (
    <Stack spacing={2.25}>
      <Box>
        <Breadcrumbs sx={{ mb: 1 }}>
          <Typography variant="body2">Soporte Técnico</Typography>
          <Typography variant="body2">Incidencia</Typography>
        </Breadcrumbs>
        <Button
          startIcon={<ArrowBack />}
          onClick={() => void navigate(`/soporte/incidencias`)}
        >
          Volver a Incidencias
        </Button>
      </Box>
      {error ? (
        <Alert severity={isConcurrencyConflict(error) ? 'warning' : 'error'}>
          {isConcurrencyConflict(error)
            ? 'Otro usuario modificó este registro. Recarga los datos antes de continuar.'
            : supportErrorMessage(error)}
        </Alert>
      ) : null}
      <Card variant="outlined">
        <CardContent>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            sx={{ justifyContent: 'space-between' }}
          >
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 800 }}>
                {data.codigo}
              </Typography>
              <Typography color="text.secondary">Solicitud: {data.solicitud.asunto}</Typography>
            </Box>
            <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
              <IncidenceStatusChip estado={data.estadoActual} />
              <Chip color="warning" label={`Prioridad ${data.prioridadActual ?? '—'}`} />
              {data.tipoDeterminacionPrioridadActual === 'AJUSTE_MANUAL' ? (
                <Chip color="info" label="Ajuste manual vigente" />
              ) : null}
            </Stack>
          </Stack>
          <Divider sx={{ my: 2 }} />
          <Typography sx={{ fontWeight: 700 }}>
            {data.clasificacion.codigo} · {data.clasificacion.nombre}
          </Typography>
          <Typography sx={{ mt: 0.75, whiteSpace: 'pre-wrap' }}>{data.problema}</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }}>
            <Typography>
              Impacto: <b>{data.impacto}</b>
            </Typography>
            <Typography>
              Severidad: <b>{data.severidad}</b>
            </Typography>
            <Typography>
              Unidad: <b>{data.unidadSolicitante.nombre}</b>
            </Typography>
          </Stack>
        </CardContent>
      </Card>
      <Card variant="outlined">
        <CardContent>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            Gestión autorizada
          </Typography>
          {terminal ? (
            <Alert severity="info" sx={{ mt: 1 }}>
              La incidencia está en estado terminal y no admite cambios de Bien ni prioridad.
            </Alert>
          ) : null}
          <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', mt: 1.5 }}>
            {puedeTomarTicket ? (
              <Button
                variant="contained"
                disabled={changeState.isPending}
                onClick={() =>
                  changeState.mutate({
                    nuevoEstado: 'EN_ATENCION',
                    motivo: '',
                    observaciones: 'Ticket tomado para atención por el personal de Informática.',
                  })
                }
              >
                Tomar ticket
              </Button>
            ) : null}
            {puedeFinalizarAtencion ? (
              <Button
                variant={data.estadoActual === 'RESUELTA' ? 'contained' : 'outlined'}
                disabled={changeState.isPending}
                onClick={() => setFinishOpen(true)}
              >
                {data.estadoActual === 'RESUELTA' ? 'Cerrar ticket' : 'Finalizar atención'}
              </Button>
            ) : null}
            {permissions.incidenciasActualizar && !terminal ? (
              <ImpactDialog
                initial={data}
                pending={impact.isPending}
                onSubmit={(v) => impact.mutate(v)}
              />
            ) : null}
            {permissions.incidenciasActualizar && !terminal ? (
              <AssetDialog
                initial={data.bienTecnologicoId}
                pending={asset.isPending}
                error={asset.error instanceof Error ? asset.error.message : undefined}
                onSubmit={(v) => asset.mutate(v)}
              />
            ) : null}
            {permissions.incidenciasCambiarEstado && !terminal && data.secuenciaEstadoActual ? (
              <StateDialog
                pending={changeState.isPending}
                onSubmit={(v) => changeState.mutate(v)}
              />
            ) : null}
            {permissions.incidenciasAjustarPrioridad &&
              !terminal &&
              data.secuenciaPrioridadActual ? (
              <PriorityDialog pending={adjust.isPending} onSubmit={(v) => adjust.mutate(v)} />
            ) : null}
          </Stack>
          {fichaVinculada ? (
            <Alert severity="info" sx={{ mt: 1.5 }}>
              Ficha de Pedido solicitada: {fichaVinculada.numeroDocumento} · estado{' '}
              {fichaVinculada.estado.replaceAll('_', ' ')}.
              <Button
                size="small"
                sx={{ ml: 1 }}
                onClick={() =>
                  void navigate(`/documentos-y-firma/fichas-pedido?incidenciaId=${id}`)
                }
              >
                Ver ficha
              </Button>
            </Alert>
          ) : null}
        </CardContent>
      </Card>
      <FinishAttentionDialog
        open={finishOpen}
        estado={data.estadoActual}
        pending={changeState.isPending}
        onClose={() => setFinishOpen(false)}
        onSimple={() => {
          setFinishOpen(false);
          changeState.mutate({
            nuevoEstado: 'RESUELTA',
            motivo: '',
            observaciones: 'Atención básica finalizada. Pendiente de cierre del ticket.',
          });
        }}
        onCloseTicket={() => {
          setFinishOpen(false);
          changeState.mutate({
            nuevoEstado: 'CERRADA',
            motivo: '',
            observaciones: 'Ticket cerrado después de una atención básica resuelta.',
          });
        }}
        onRequestFicha={() => {
          setFinishOpen(false);
          void navigate(`/documentos-y-firma/fichas-pedido?incidenciaId=${id}&nueva=1`);
        }}
      />
      <Card variant="outlined">
        <CardContent>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            Historial de estados
          </Typography>
          <Stack divider={<Divider flexItem />} sx={{ mt: 1 }}>
            {data.historialEstado?.map((h) => (
              <Box key={h.secuencia}>
                <Typography sx={{ fontWeight: 700 }}>
                  #{h.secuencia} · {h.estadoNuevo.replaceAll('_', ' ')}
                </Typography>
                <Typography variant="body2">
                  {format(h.fecha)}
                  {h.motivo ? ` · Motivo: ${h.motivo}` : ''}
                </Typography>
              </Box>
            )) ?? (
                <Typography color="text.secondary">
                  El historial no fue incluido por el servidor.
                </Typography>
              )}
          </Stack>
        </CardContent>
      </Card>
      <Card variant="outlined">
        <CardContent>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            Historial de prioridad
          </Typography>
          <Stack divider={<Divider flexItem />} sx={{ mt: 1 }}>
            {data.historialPrioridad?.map((h) => (
              <Box key={h.secuencia}>
                <Typography sx={{ fontWeight: 700 }}>
                  #{h.secuencia} · {h.prioridadSnapshot} ·{' '}
                  {h.tipo === 'AJUSTE_MANUAL' ? 'Ajuste manual' : 'Calculada'}
                </Typography>
                <Typography variant="body2">
                  {format(h.fecha)} · Criticidad {h.criticidadSnapshot}, impacto {h.impactoSnapshot}
                  , severidad {h.severidadSnapshot}
                  {h.motivoAjuste ? ` · Motivo: ${h.motivoAjuste}` : ''}
                </Typography>
              </Box>
            )) ?? (
                <Typography color="text.secondary">
                  El historial no fue incluido por el servidor.
                </Typography>
              )}
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}

function FinishAttentionDialog({
  open,
  estado,
  pending,
  onClose,
  onSimple,
  onCloseTicket,
  onRequestFicha,
}: {
  open: boolean;
  estado: string | null;
  pending: boolean;
  onClose: () => void;
  onSimple: () => void;
  onCloseTicket: () => void;
  onRequestFicha: () => void;
}) {
  const resuelta = estado === 'RESUELTA';
  return (
    <Dialog open={open} onClose={() => !pending && onClose()} fullWidth maxWidth="sm">
      <DialogTitle>{resuelta ? 'Cerrar ticket resuelto' : 'Finalizar atención'}</DialogTitle>
      <DialogContent>
        {resuelta ? (
          <Alert severity="success">
            La atención básica ya fue registrada como resuelta. Confirma el cierre para terminar el
            ticket.
          </Alert>
        ) : (
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <Alert severity="info">
              Elige la ruta que corresponde al trabajo realizado. No se creará ningún documento con
              datos inventados.
            </Alert>
            <Card variant="outlined">
              <CardContent>
                <Typography sx={{ fontWeight: 800 }}>Atención simple</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  Para una solución básica que no requiere mantenimiento ni documentación adicional.
                  El ticket pasará a Resuelta; después podrás cerrarlo.
                </Typography>
                <Button sx={{ mt: 1.5 }} variant="contained" onClick={onSimple} disabled={pending}>
                  Marcar como resuelta
                </Button>
              </CardContent>
            </Card>
            <Card variant="outlined">
              <CardContent>
                <Typography sx={{ fontWeight: 800 }}>Requiere mantenimiento</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  Crea una Ficha de Pedido vinculada a esta incidencia. El ticket permanece en atención
                  hasta que se complete el trámite. Si luego hace falta una Ficha de Soporte, se indica
                  desde la ficha de pedido creada.
                </Typography>
                <Button sx={{ mt: 1.5 }} variant="outlined" onClick={onRequestFicha} disabled={pending}>
                  Solicitar Ficha de Pedido
                </Button>
              </CardContent>
            </Card>
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={pending}>Cancelar</Button>
        {resuelta ? (
          <Button variant="contained" color="success" onClick={onCloseTicket} disabled={pending}>
            Cerrar ticket
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}

function ImpactDialog({
  initial,
  pending,
  onSubmit,
}: {
  initial: { impacto: 'BAJO' | 'MEDIO' | 'ALTO'; severidad: 'BAJA' | 'MEDIA' | 'ALTA' };
  pending: boolean;
  onSubmit: (v: z.infer<typeof impactoSchema>) => void;
}) {
  const [open, setOpen] = useState(false);
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(impactoSchema),
    defaultValues: initial,
  });
  return (
    <>
      <Button startIcon={<Edit />} variant="outlined" onClick={() => setOpen(true)}>
        Impacto y severidad
      </Button>
      <Dialog open={open} onClose={() => !pending && setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Actualizar impacto y severidad</DialogTitle>
        <form onSubmit={handleSubmit((v) => onSubmit(v))}>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 0.5 }}>
              {(['impacto', 'severidad'] as const).map((name) => (
                <Controller
                  key={name}
                  name={name}
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      select
                      label={name === 'impacto' ? 'Impacto' : 'Severidad'}
                    >
                      {(name === 'impacto'
                        ? ['BAJO', 'MEDIO', 'ALTO']
                        : ['BAJA', 'MEDIA', 'ALTA']
                      ).map((v) => (
                        <MenuItem key={v} value={v}>
                          {v}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              ))}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="contained" disabled={pending}>
              Guardar
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}
function AssetDialog({
  initial,
  pending,
  error,
  onSubmit,
}: {
  initial: number | null;
  pending: boolean;
  error?: string | undefined;
  onSubmit: (v: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const { control, handleSubmit } = useForm<{ bienTecnologicoId: number | null }>({
    defaultValues: { bienTecnologicoId: initial },
  });
  return (
    <>
      <Button variant="outlined" onClick={() => setOpen(true)}>
        Identificar Bien
      </Button>
      <Dialog open={open} onClose={() => !pending && setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Identificar Bien tecnológico</DialogTitle>
        <form onSubmit={handleSubmit((v) => onSubmit(v.bienTecnologicoId))}>
          <DialogContent sx={{ pt: '20px !important' }}>
            {error ? <Alert severity="error">{error}</Alert> : null}
            <Controller
              name="bienTecnologicoId"
              control={control}
              render={({ field }) => (
                <SupportAssetSelector
                  value={field.value}
                  onChange={field.onChange}
                  disabled={pending}
                />
              )}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="contained" disabled={pending}>
              Guardar
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}
function StateDialog({
  pending,
  onSubmit,
}: {
  pending: boolean;
  onSubmit: (v: z.infer<typeof estadoSchema>) => void;
}) {
  const [open, setOpen] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(estadoSchema),
    defaultValues: { nuevoEstado: 'EN_ATENCION' as const, motivo: '', observaciones: '' },
  });
  return (
    <>
      <Button variant="contained" onClick={() => setOpen(true)}>
        Cambiar estado
      </Button>
      <Dialog open={open} onClose={() => !pending && setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Cambiar estado</DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 0.5 }}>
              <Controller
                name="nuevoEstado"
                control={control}
                render={({ field }) => (
                  <TextField {...field} select label="Nuevo estado">
                    {estados.map((v) => (
                      <MenuItem key={v} value={v}>
                        {v.replaceAll('_', ' ')}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
              <Controller
                name="motivo"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Motivo"
                    error={Boolean(errors.motivo)}
                    helperText={errors.motivo?.message}
                    multiline
                    minRows={2}
                  />
                )}
              />
              <Controller
                name="observaciones"
                control={control}
                render={({ field }) => (
                  <TextField {...field} label="Observaciones" multiline minRows={2} />
                )}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="contained" disabled={pending}>
              Confirmar cambio
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}
function PriorityDialog({
  pending,
  onSubmit,
}: {
  pending: boolean;
  onSubmit: (v: z.infer<typeof prioridadSchema>) => void;
}) {
  const [open, setOpen] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(prioridadSchema),
    defaultValues: { prioridad: 'MEDIA' as const, motivo: '' },
  });
  return (
    <>
      <Button variant="outlined" onClick={() => setOpen(true)}>
        Ajustar prioridad
      </Button>
      <Dialog open={open} onClose={() => !pending && setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Ajuste manual de prioridad</DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogContent>
            <Alert severity="warning" sx={{ mb: 2 }}>
              Este ajuste queda registrado en el historial y exige motivo.
            </Alert>
            <Stack spacing={2}>
              <Controller
                name="prioridad"
                control={control}
                render={({ field }) => (
                  <TextField {...field} select label="Prioridad">
                    {prioridades.map((v) => (
                      <MenuItem key={v} value={v}>
                        {v}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
              <Controller
                name="motivo"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Motivo"
                    required
                    multiline
                    minRows={3}
                    error={Boolean(errors.motivo)}
                    helperText={errors.motivo?.message}
                  />
                )}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="contained" disabled={pending}>
              Confirmar ajuste
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}
