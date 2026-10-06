import { Add, Close, CompareArrows, LocationOn } from '@mui/icons-material';
import {
  Alert,
  Box,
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
import { toIsoWithZone } from '../../../shared/dates/institutional-time';
import { inventarioApi } from '../api/inventario-api';
import { inventarioKeys } from '../api/inventario-query-keys';
import type { InventoryCommandValues } from '../schemas/inventory-command.schema';
import type { AsignacionBien } from '../types/inventario';
import { ErrorState, LoadingState, EmptyState } from './page-state';
import { InventoryCommandDialog, type InventoryCommandKind } from './inventory-command-dialog';

function formatInstant(value: string | null | undefined): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  }).format(new Date(value));
}

const nullable = (value?: string) => value?.trim() || null;
const iso = toIsoWithZone;

export function AssignmentsPanel({
  bienId,
  canCreate,
  canUpdate,
  canSelectOrganization,
}: {
  bienId: number;
  canCreate: boolean;
  canUpdate: boolean;
  canSelectOrganization: boolean;
}): React.JSX.Element {
  const queryClient = useQueryClient();
  const [command, setCommand] = useState<InventoryCommandKind | null>(null);
  const query = useQuery({
    queryKey: inventarioKeys.asignaciones(bienId),
    queryFn: ({ signal }) => inventarioApi.asignaciones(bienId, signal),
  });
  const mutation = useMutation({
    mutationFn: ({
      kind,
      values,
    }: {
      kind: InventoryCommandKind;
      values: InventoryCommandValues;
    }) => {
      const current = query.data?.actual;
      if (kind === 'crear-asignacion') {
        return inventarioApi.crearAsignacion(bienId, {
          modalidad: values.modalidad!,
          unidadOrganizacionalId: values.unidadId!,
          personaId: values.modalidad === 'INDIVIDUAL' ? values.personaId : null,
          vigenteDesde: iso(values.fecha),
          observaciones: nullable(values.observaciones),
        });
      }
      if (!current) throw new Error('La asignación vigente ya no está disponible.');
      if (kind === 'cerrar-asignacion') {
        return inventarioApi.cerrarAsignacion(bienId, current.asignacionId, {
          version: current.version,
          fechaCierre: iso(values.fecha),
        });
      }
      return inventarioApi.reasignarAsignacion(bienId, current.asignacionId, {
        version: current.version,
        modalidad: values.modalidad!,
        unidadOrganizacionalId: values.unidadId!,
        personaId: values.modalidad === 'INDIVIDUAL' ? values.personaId : null,
        fechaEfectiva: iso(values.fecha),
        observaciones: nullable(values.observaciones),
      });
    },
    onSuccess: async () => {
      setCommand(null);
      await queryClient.invalidateQueries({ queryKey: inventarioKeys.asignaciones(bienId) });
    },
  });

  if (query.isLoading) return <LoadingState />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const current = query.data?.actual;
  const history = (query.data?.historial ?? []).filter(
    (item) => item.asignacionId !== current?.asignacionId,
  );

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1, justifyContent: 'flex-end' }}>
        {!current && canCreate && canSelectOrganization && (
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => setCommand('crear-asignacion')}
          >
            Registrar asignación
          </Button>
        )}
        {current && canUpdate && (
          <>
            {canSelectOrganization && (
              <Button
                variant="outlined"
                startIcon={<CompareArrows />}
                onClick={() => setCommand('reasignar-asignacion')}
              >
                Reasignar
              </Button>
            )}
            <Button
              color="warning"
              variant="outlined"
              startIcon={<Close />}
              onClick={() => setCommand('cerrar-asignacion')}
            >
              Cerrar asignación
            </Button>
          </>
        )}
      </Stack>
      {!canSelectOrganization && (canCreate || canUpdate) && (
        <Alert severity="warning">
          Las acciones que eligen Unidad, Persona o Ubicación requieren además acceso de consulta a
          Organización.
        </Alert>
      )}
      {current ? (
        <AssignmentCard item={current} current />
      ) : (
        <Alert severity="info">El Bien no tiene una asignación formal vigente.</Alert>
      )}
      <Typography variant="h6">Historial</Typography>
      {!history.length ? (
        <EmptyState message="No hay asignaciones históricas." />
      ) : (
        history.map((item) => <AssignmentCard key={item.asignacionId} item={item} />)
      )}
      {command && (
        <InventoryCommandDialog
          open
          kind={command}
          pending={mutation.isPending}
          error={mutation.error instanceof Error ? mutation.error.message : undefined}
          onClose={() => {
            mutation.reset();
            setCommand(null);
          }}
          onSubmit={(values) => mutation.mutate({ kind: command, values })}
        />
      )}
    </Stack>
  );
}

function AssignmentCard({
  item,
  current = false,
}: {
  item: AsignacionBien;
  current?: boolean;
}): React.JSX.Element {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          sx={{ gap: 1, justifyContent: 'space-between' }}
        >
          <Box>
            <Typography sx={{ fontWeight: 700 }}>{item.unidadNombre}</Typography>
            <Typography color="text.secondary">
              {item.modalidad === 'INDIVIDUAL'
                ? item.personaNombre
                : 'Responsabilidad de la Unidad'}
            </Typography>
          </Box>
          <Chip
            label={current ? 'Vigente' : 'Cerrada'}
            color={current ? 'success' : 'default'}
            size="small"
          />
        </Stack>
        <Divider sx={{ my: 1.5 }} />
        <Typography variant="body2">Desde: {formatInstant(item.vigenteDesde)}</Typography>
        <Typography variant="body2">Hasta: {formatInstant(item.vigenteHasta)}</Typography>
        {item.observaciones && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {item.observaciones}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

export function MovementsPanel({
  bienId,
  assignment,
  canCreateAssignment,
  canUpdateAssignment,
  canRegister,
  canSelectOrganization,
}: {
  bienId: number;
  assignment: AsignacionBien | null;
  canCreateAssignment: boolean;
  canUpdateAssignment: boolean;
  canRegister: boolean;
  canSelectOrganization: boolean;
}): React.JSX.Element {
  const queryClient = useQueryClient();
  const [command, setCommand] = useState<InventoryCommandKind | null>(null);
  const query = useQuery({
    queryKey: inventarioKeys.movimientos(bienId),
    queryFn: ({ signal }) => inventarioApi.movimientos(bienId, signal),
  });
  const mutation = useMutation({
    mutationFn: ({
      kind,
      values,
    }: {
      kind: InventoryCommandKind;
      values: InventoryCommandValues;
    }) => {
      const common = {
        fechaEfectiva: iso(values.fecha),
        motivo: nullable(values.motivo),
      };
      if (kind === 'regularizar') {
        return inventarioApi.regularizarMovimiento(bienId, {
          unidadDestinoId: values.unidadId!,
          ubicacionDestinoId: values.ubicacionId!,
          ...common,
          observaciones: nullable(values.observaciones),
        });
      }
      if (kind === 'cambiar-ambiente') {
        return inventarioApi.cambiarAmbiente(bienId, {
          ubicacionDestinoId: values.ubicacionId!,
          ...common,
          observaciones: nullable(values.observaciones),
        });
      }
      const payload = {
        modalidad: values.modalidad!,
        unidadOrganizacionalId: values.unidadId!,
        personaId: values.modalidad === 'INDIVIDUAL' ? values.personaId : null,
        ubicacionDestinoId: values.ubicacionId!,
        ...common,
        observacionesAsignacion: nullable(values.observaciones),
        observacionesMovimiento: nullable(values.observacionesMovimiento),
      };
      if (kind === 'entregar') return inventarioApi.entregar(bienId, payload);
      if (!assignment) throw new Error('La asignación vigente ya no está disponible.');
      return inventarioApi.reasignarConMovimiento(bienId, {
        ...payload,
        version: assignment.version,
      });
    },
    onSuccess: async () => {
      setCommand(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: inventarioKeys.movimientos(bienId) }),
        queryClient.invalidateQueries({ queryKey: inventarioKeys.asignaciones(bienId) }),
      ]);
    },
  });

  if (query.isLoading) return <LoadingState />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const current = query.data?.situacionActual;
  const history = query.data?.historial ?? [];

  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ gap: 1, justifyContent: 'flex-end', flexWrap: 'wrap' }}
      >
        {!current && canRegister && canSelectOrganization && (
          <Button
            variant="contained"
            startIcon={<LocationOn />}
            onClick={() => setCommand('regularizar')}
          >
            Inicializar ubicación
          </Button>
        )}
        {current && canRegister && canSelectOrganization && (
          <Button
            variant="outlined"
            startIcon={<LocationOn />}
            onClick={() => setCommand('cambiar-ambiente')}
          >
            Cambiar ambiente
          </Button>
        )}
        {current && !assignment && canRegister && canCreateAssignment && canSelectOrganization && (
          <Button variant="contained" startIcon={<Add />} onClick={() => setCommand('entregar')}>
            Registrar entrega
          </Button>
        )}
        {current && assignment && canRegister && canUpdateAssignment && canSelectOrganization && (
          <Button
            variant="contained"
            startIcon={<CompareArrows />}
            onClick={() => setCommand('reasignar-moviendo')}
          >
            Reasignar y mover
          </Button>
        )}
      </Stack>
      {!canSelectOrganization && canRegister && (
        <Alert severity="warning">
          Registrar movimientos requiere seleccionar datos de Organización, pero tu sesión no puede
          consultarlos.
        </Alert>
      )}
      {current ? (
        <Alert severity="info">
          Ubicación actual: {current.ubicacionDestinoNombre} · {current.unidadDestinoNombre}
        </Alert>
      ) : (
        <Alert severity="warning">La historia física aún no fue inicializada.</Alert>
      )}
      <Typography variant="h6">Historial físico</Typography>
      {!history.length ? (
        <EmptyState message="No hay movimientos registrados." />
      ) : (
        history.map((item) => (
          <Card key={item.movimientoId} variant="outlined">
            <CardContent>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                sx={{ gap: 1, justifyContent: 'space-between' }}
              >
                <Box>
                  <Typography sx={{ fontWeight: 700 }}>
                    #{item.secuencia} · {item.tipoMovimiento.replaceAll('_', ' ')}
                  </Typography>
                  <Typography color="text.secondary">
                    {item.unidadOrigenNombre ?? 'Sin origen'} /{' '}
                    {item.ubicacionOrigenNombre ?? 'Sin origen'} → {item.unidadDestinoNombre} /{' '}
                    {item.ubicacionDestinoNombre}
                  </Typography>
                </Box>
                <Typography variant="body2">{formatInstant(item.fechaEfectiva)}</Typography>
              </Stack>
              {(item.motivo || item.observaciones) && <Divider sx={{ my: 1.5 }} />}
              {item.motivo && <Typography variant="body2">Motivo: {item.motivo}</Typography>}
              {item.observaciones && (
                <Typography variant="body2" color="text.secondary">
                  {item.observaciones}
                </Typography>
              )}
            </CardContent>
          </Card>
        ))
      )}
      {command && (
        <InventoryCommandDialog
          open
          kind={command}
          pending={mutation.isPending}
          error={mutation.error instanceof Error ? mutation.error.message : undefined}
          onClose={() => {
            mutation.reset();
            setCommand(null);
          }}
          onSubmit={(values) => mutation.mutate({ kind: command, values })}
        />
      )}
    </Stack>
  );
}
