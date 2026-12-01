import { DeleteOutlined, History, PersonSearch } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError } from '../../../shared/api/http-client';
import { organizacionApi } from '../api/organizacion-api';
import { organizacionKeys } from '../api/organizacion-query-keys';
import { EmptyState, ErrorState, LoadingState } from '../components/page-state';
import { RemoteOrganizationSelector } from '../components/remote-organization-selector';
import { useOrganizationPermissions } from '../hooks/use-organization-permissions';
import type { Persona } from '../types/organizacion';
import { formatLima, isFutureDate, nowInLimaLocal, toIsoWithZone } from '../utils/dates';
import { organizationError } from '../utils/errors';

export default function PersonAssignmentsPage(): React.JSX.Element {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Persona>();
  const [tab, setTab] = useState(0);
  const [dialog, setDialog] = useState<'assign' | 'reassign' | 'function'>();
  const [targetId, setTargetId] = useState('');
  const [date, setDate] = useState('');
  const [cargo, setCargo] = useState('');
  const [mode, setMode] = useState<'TITULAR' | 'ENCARGADO' | 'SUPLENTE'>('TITULAR');
  const [finishTarget, setFinishTarget] = useState<{
    type: 'org' | 'function';
    id: number;
    detail: string;
  }>();
  const [finishDate, setFinishDate] = useState('');

  const permissions = useOrganizationPermissions();
  const qc = useQueryClient();

  const people = useQuery({
    queryKey: organizacionKeys.personas(1, 25, search),
    queryFn: ({ signal }) => organizacionApi.personas(1, 25, search, signal),
    enabled: permissions.consultar && search.trim().length >= 2,
  });

  const org = useQuery({
    queryKey: [...organizacionKeys.persona(selected?.personaId ?? 0), 'org'],
    queryFn: ({ signal }) => organizacionApi.historialOrganizacion(selected!.personaId, signal),
    enabled: permissions.consultar && Boolean(selected),
  });

  const functions = useQuery({
    queryKey: [...organizacionKeys.persona(selected?.personaId ?? 0), 'functions'],
    queryFn: ({ signal }) => organizacionApi.historialFunciones(selected!.personaId, signal),
    enabled: permissions.consultar && Boolean(selected),
  });

  const organizationNames = useQueries({
    queries: (org.data ?? []).map((assignment) => ({
      queryKey: [...organizacionKeys.unidad(assignment.unidadId), 'display-name'],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        organizacionApi.unidad(assignment.unidadId, signal),
      enabled: permissions.consultar,
      staleTime: 60_000,
    })),
  });

  const functionNames = useQueries({
    queries: (functions.data ?? []).map((assignment) => ({
      queryKey: [...organizacionKeys.funcion(assignment.funcionId), 'display-name'],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        organizacionApi.funcion(assignment.funcionId, signal),
      enabled: permissions.consultar,
      staleTime: 60_000,
    })),
  });

  const mutation = useMutation({
    mutationFn: async () => {
      if (!selected || !date) throw new Error('Completa los datos requeridos.');
      const instant = toIsoWithZone(date);
      if (dialog === 'function') {
        return organizacionApi.asignarFuncion({
          personaId: selected.personaId,
          funcionId: Number(targetId),
          modalidad: mode,
          vigenteDesde: instant,
        });
      }
      if (dialog === 'reassign') {
        return organizacionApi.reasignarPersona(selected.personaId, {
          unidadId: Number(targetId),
          instante: instant,
          ...(cargo ? { cargoReferencia: cargo } : {}),
        });
      }
      return organizacionApi.asignarPersona({
        personaId: selected.personaId,
        unidadId: Number(targetId),
        vigenteDesde: instant,
        ...(cargo ? { cargoReferencia: cargo } : {}),
      });
    },
    onSuccess: async () => {
      setDialog(undefined);
      setTargetId('');
      setDate('');
      setCargo('');
      await qc.invalidateQueries({ queryKey: organizacionKeys.persona(selected?.personaId ?? 0) });
      await qc.invalidateQueries({ queryKey: organizacionKeys.all });
    },
  });

  const finish = useMutation<unknown, Error, { type: 'org' | 'function'; id: number }>({
    mutationFn: async ({ type, id }) =>
      type === 'org'
        ? organizacionApi.finalizarAsignacion(id, toIsoWithZone(finishDate))
        : organizacionApi.finalizarFuncion(id, toIsoWithZone(finishDate)),
    onSuccess: async () => {
      setFinishTarget(undefined);
      setFinishDate('');
      await qc.invalidateQueries({ queryKey: organizacionKeys.persona(selected?.personaId ?? 0) });
      await qc.invalidateQueries({ queryKey: organizacionKeys.all });
    },
  });

  const hidePerson = useMutation({
    mutationFn: async () => {
      if (!selected?.version) throw new Error('No se pudo validar la versión de la persona. Actualiza la página.');
      return organizacionApi.editarPersona(selected.personaId, {
        version: selected.version,
        estado: 'INACTIVO',
      });
    },
    onSuccess: async () => {
      setSelected(undefined);
      await qc.invalidateQueries({ queryKey: organizacionKeys.all });
    },
  });

  if (!permissions.consultar) {
    return (
      <ErrorState error={new ApiError(403, 'No tienes permiso para consultar Organización.')} />
    );
  }

  const activeOrg = org.data?.find((item) => item.vigenteHasta === null);

  const openAssignOrReassign = (type: 'assign' | 'reassign' | 'function') => {
    setDialog(type);
    setDate(nowInLimaLocal());
    setTargetId('');
    setCargo('');
    mutation.reset();
  };

  const openFinish = (type: 'org' | 'function', id: number, detail: string) => {
    setFinishTarget({ type, id, detail });
    setFinishDate(nowInLimaLocal());
    finish.reset();
  };

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4">Asignaciones de personas</Typography>
        <Typography color="text.secondary">
          Consulta y administra el historial organizacional e institucional de las Personas. Las
          fechas se registran y presentan en hora local de America/Lima.
        </Typography>
      </Box>

      <TextField
        label="Buscar Persona"
        placeholder="Escribe al menos 2 caracteres del nombre o apellido"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        slotProps={{ input: { startAdornment: <PersonSearch sx={{ mr: 1 }} /> } }}
      />

      {people.isLoading && <LoadingState />}
      {people.isError && <ErrorState error={people.error} />}
      {people.data && !people.data.items.length && (
        <EmptyState message="No se encontraron Personas con ese criterio de búsqueda." />
      )}

      <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 2 }}>
        {people.data && people.data.items.length > 0 && (
          <Stack spacing={1} sx={{ flex: 1 }}>
            {people.data.items.map((person) => (
              <Button
                key={person.personaId}
                variant={selected?.personaId === person.personaId ? 'contained' : 'outlined'}
                onClick={() => setSelected(person)}
                sx={{ justifyContent: 'flex-start', textAlign: 'left' }}
              >
                {person.nombres} {person.apellidos}
              </Button>
            ))}
          </Stack>
        )}

        {selected && (
          <Card variant="outlined" sx={{ flex: 2 }}>
            <CardContent>
              <Stack spacing={2}>
                <Typography variant="h6">
                  {selected.nombres} {selected.apellidos}
                </Typography>

                <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
                  {permissions.personas && (
                    <Button
                      variant="contained"
                      onClick={() => openAssignOrReassign(activeOrg ? 'reassign' : 'assign')}
                    >
                      {activeOrg ? 'Reasignar unidad' : 'Asignar unidad'}
                    </Button>
                  )}
                  {permissions.funciones && (
                    <Button variant="outlined" onClick={() => openAssignOrReassign('function')}>
                      Asignar función
                    </Button>
                  )}
                  {permissions.personas && (
                    <Button
                      color="error"
                      variant="outlined"
                      startIcon={<DeleteOutlined />}
                      disabled={hidePerson.isPending}
                      onClick={() => {
                        if (
                          window.confirm(
                            `¿Deseas ocultar a ${selected.nombres} ${selected.apellidos}? La persona y su historial se conservarán.`,
                          )
                        )
                          hidePerson.mutate();
                      }}
                    >
                      Ocultar persona
                    </Button>
                  )}
                </Stack>
                {hidePerson.isError && (
                  <Alert severity="error">{hidePerson.error.message}</Alert>
                )}

                <Tabs value={tab} onChange={(_, v: number) => setTab(v)}>
                  <Tab icon={<History />} iconPosition="start" label="Organización" />
                  <Tab label="Funciones institucionales" />
                </Tabs>

                {tab === 0 ? (
                  org.isLoading ? (
                    <LoadingState />
                  ) : org.isError ? (
                    <ErrorState error={org.error} />
                  ) : !org.data?.length ? (
                    <EmptyState message="Sin historial organizacional registrado." />
                  ) : (
                    org.data.map((item, index) => (
                      <Card key={item.asignacionId} variant="outlined">
                        <CardContent>
                          <Stack
                            direction="row"
                            sx={{ justifyContent: 'space-between', alignItems: 'center' }}
                          >
                            <Box>
                              <Typography sx={{ fontWeight: 600 }}>
                                Unidad #{item.unidadId} ·{' '}
                                {organizationNames[index]?.data?.nombreOficial ??
                                  'Unidad organizacional'}
                                {item.cargoReferencia ? ` · Cargo: ${item.cargoReferencia}` : ''}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Vigencia: {formatLima(item.vigenteDesde)} —{' '}
                                {formatLima(item.vigenteHasta)}
                              </Typography>
                              {!item.vigenteHasta && isFutureDate(item.vigenteDesde) && (
                                <Chip
                                  size="small"
                                  color="info"
                                  label="Asignación futura"
                                  sx={{ mt: 0.5 }}
                                />
                              )}
                              {!item.vigenteHasta && !isFutureDate(item.vigenteDesde) && (
                                <Chip
                                  size="small"
                                  color="success"
                                  label="Asignación activa"
                                  sx={{ mt: 0.5 }}
                                />
                              )}
                            </Box>
                            {!item.vigenteHasta && permissions.personas && (
                              <Button
                                color="error"
                                variant="outlined"
                                size="small"
                                onClick={() =>
                                  openFinish(
                                    'org',
                                    item.asignacionId,
                                    organizationNames[index]?.data?.nombreOficial ??
                                      'Unidad organizacional seleccionada',
                                  )
                                }
                              >
                                Finalizar
                              </Button>
                            )}
                          </Stack>
                        </CardContent>
                      </Card>
                    ))
                  )
                ) : functions.isLoading ? (
                  <LoadingState />
                ) : functions.isError ? (
                  <ErrorState error={functions.error} />
                ) : !functions.data?.length ? (
                  <EmptyState message="Sin funciones institucionales asignadas." />
                ) : (
                  functions.data.map((item, index) => (
                    <Card key={item.asignacionId} variant="outlined">
                      <CardContent>
                        <Stack
                          direction="row"
                          sx={{ justifyContent: 'space-between', alignItems: 'center' }}
                        >
                          <Box>
                            <Typography sx={{ fontWeight: 600 }}>
                              Función #{item.funcionId} · Modalidad: {item.modalidad} ·{' '}
                              {functionNames[index]?.data?.nombre ?? 'Función institucional'}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              Vigencia: {formatLima(item.vigenteDesde)} —{' '}
                              {formatLima(item.vigenteHasta)}
                            </Typography>
                            {!item.vigenteHasta && isFutureDate(item.vigenteDesde) && (
                              <Chip
                                size="small"
                                color="info"
                                label="Asignación futura"
                                sx={{ mt: 0.5 }}
                              />
                            )}
                            {!item.vigenteHasta && !isFutureDate(item.vigenteDesde) && (
                              <Chip
                                size="small"
                                color="success"
                                label="Función activa"
                                sx={{ mt: 0.5 }}
                              />
                            )}
                          </Box>
                          {!item.vigenteHasta && permissions.funciones && (
                            <Button
                              color="error"
                              variant="outlined"
                              size="small"
                              onClick={() =>
                                openFinish(
                                  'function',
                                  item.asignacionId,
                                  functionNames[index]?.data?.nombre ??
                                    'Función institucional seleccionada',
                                )
                              }
                            >
                              Finalizar función
                            </Button>
                          )}
                        </Stack>
                      </CardContent>
                    </Card>
                  ))
                )}
              </Stack>
            </CardContent>
          </Card>
        )}
      </Stack>

      {/* Diálogo para asignar unidad / reasignar / asignar función */}
      <Dialog
        open={Boolean(dialog)}
        onClose={() => !mutation.isPending && setDialog(undefined)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {dialog === 'reassign'
            ? 'Reasignar Persona a otra Unidad'
            : dialog === 'function'
              ? 'Asignar función institucional'
              : 'Asignar Persona a una unidad'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Persona:{' '}
              <strong>
                {selected?.nombres} {selected?.apellidos}
              </strong>
            </Typography>

            {dialog === 'reassign' && (
              <Alert severity="info">
                La reasignación finaliza la asignación actual en la misma fecha/hora en que entra en
                vigencia la nueva unidad, garantizando continuidad sin solapamientos en una sola
                operación atómica.
              </Alert>
            )}

            {mutation.error && <Alert severity="error">{organizationError(mutation.error)}</Alert>}

            <RemoteOrganizationSelector
              kind={dialog === 'function' ? 'funcion' : 'unidad'}
              label={dialog === 'function' ? 'Función institucional' : 'Unidad destino'}
              value={targetId ? Number(targetId) : null}
              onChange={(id) => setTargetId(id === null ? '' : String(id))}
            />

            {dialog === 'function' && (
              <TextField
                select
                label="Modalidad"
                value={mode}
                onChange={(e) => setMode(e.target.value as typeof mode)}
              >
                {['TITULAR', 'ENCARGADO', 'SUPLENTE'].map((value) => (
                  <MenuItem key={value} value={value}>
                    {value}
                  </MenuItem>
                ))}
              </TextField>
            )}

            {dialog !== 'function' && (
              <TextField
                label="Cargo de referencia (opcional)"
                value={cargo}
                onChange={(e) => setCargo(e.target.value)}
                placeholder="Ej. Especialista de soporte"
              />
            )}

            <TextField
              label={dialog === 'reassign' ? 'Instante efectivo del cambio' : 'Inicio de vigencia'}
              type="datetime-local"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              helperText="Hora local (America/Lima); se enviará como ISO-8601 con offset -05:00."
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={mutation.isPending} onClick={() => setDialog(undefined)}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            disabled={!targetId || !date || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>

      {/* Diálogo para finalizar asignación */}
      <Dialog
        open={Boolean(finishTarget)}
        onClose={() => !finish.isPending && setFinishTarget(undefined)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {finishTarget?.type === 'org'
            ? 'Finalizar asignación organizacional'
            : 'Finalizar función institucional asignada'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Persona:{' '}
              <strong>
                {selected?.nombres} {selected?.apellidos}
              </strong>
            </Typography>
            {finishTarget?.detail && (
              <Typography variant="body2" color="text.secondary">
                Elemento: <strong>{finishTarget.detail}</strong>
              </Typography>
            )}

            {finish.error && <Alert severity="error">{organizationError(finish.error)}</Alert>}

            <TextField
              label="Fecha y hora efectiva de finalización"
              type="datetime-local"
              value={finishDate}
              onChange={(event) => setFinishDate(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              helperText="Hora local (America/Lima); se enviará como ISO-8601 con offset -05:00."
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={finish.isPending} onClick={() => setFinishTarget(undefined)}>
            Cancelar
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={!finishDate || finish.isPending}
            onClick={() => finishTarget && finish.mutate(finishTarget)}
          >
            Finalizar asignación
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
