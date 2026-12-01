import { Add, ArrowBack, CheckCircleOutlined, Edit, History } from '@mui/icons-material';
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
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../../../shared/api/http-client';
import { toIsoWithZone } from '../../../shared/dates/institutional-time';
import { inventarioApi } from '../api/inventario-api';
import { inventarioKeys } from '../api/inventario-query-keys';
import { EmptyState, ErrorState, LoadingState } from '../components/page-state';
import { StatusChip } from '../components/status-chip';
import { BienFormDialog } from '../components/bien-form-dialog';
import {
  IdentifierCommandDialog,
  type IdentifierCommandKind,
} from '../components/identifier-command-dialog';
import { AssignmentsPanel, MovementsPanel } from '../components/assignment-movement-panels';
import { useInventoryPermissions } from '../hooks/use-inventory-permissions';
import type {
  CaracteristicaValor,
  ConfiguracionCaracteristica,
  IdentificadorBien,
  CrearBienInput,
} from '../types/inventario';
import type { IdentifierCommandValues } from '../schemas/identifier-command.schema';

function DetailField({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}): React.JSX.Element {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
        {label}
      </Typography>
      <Box sx={{ mt: 0.25 }}>{value || <Typography>—</Typography>}</Box>
    </Box>
  );
}

function formatCivilDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.valueOf())) return value;
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(date);
}

function formatInstant(value: unknown): string {
  if (typeof value !== 'string') return '—';
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return value;
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  }).format(date);
}

function formatCharacteristic(
  value: CaracteristicaValor,
  configuration?: ConfiguracionCaracteristica,
): string {
  if (configuration?.tipoValor === 'BOOLEANO') return value.valor === true ? 'Sí' : 'No';
  if (configuration?.tipoValor === 'OPCION') {
    const option = configuration.opciones.find((item) => item.opcionId === Number(value.valor));
    return option?.nombre ?? String(value.valor);
  }
  return String(value.valor);
}

function Characteristics({
  values,
  configuration,
}: {
  values: CaracteristicaValor[];
  configuration: ConfiguracionCaracteristica[];
}): React.JSX.Element {
  if (!values.length) return <EmptyState message="El Bien no tiene características registradas." />;
  const byId = new Map(configuration.map((item) => [item.caracteristicaId, item]));
  return (
    <Stack spacing={1.5}>
      {values.map((value) => {
        const config = byId.get(value.caracteristicaId);
        const unit = config?.unidadMedidaNombre ?? config?.unidadMedidaCodigo;
        return (
          <Card key={value.valorId} variant="outlined">
            <CardContent>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                sx={{ gap: 1, justifyContent: 'space-between' }}
              >
                <Box>
                  <Typography sx={{ fontWeight: 700 }}>
                    {config?.nombre ?? `Característica ${value.caracteristicaId}`}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {config?.tipoValor ?? 'Tipo no disponible'}
                    {unit ? ` · ${unit}` : ''}
                  </Typography>
                </Box>
                <Typography>{formatCharacteristic(value, config)}</Typography>
              </Stack>
            </CardContent>
          </Card>
        );
      })}
    </Stack>
  );
}

function IdentifierGroup({
  title,
  items,
  empty,
  canUpdate,
  onCommand,
}: {
  title: string;
  items: IdentificadorBien[];
  empty: string;
  canUpdate?: boolean;
  onCommand?: (kind: IdentifierCommandKind, item: IdentificadorBien) => void;
}): React.JSX.Element {
  return (
    <Stack spacing={1.5}>
      <Typography variant="h6">{title}</Typography>
      {!items.length ? (
        <EmptyState message={empty} />
      ) : (
        items.map((item) => (
          <Card key={item.identificadorId} variant="outlined">
            <CardContent>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                sx={{ gap: 2, justifyContent: 'space-between' }}
              >
                <Box>
                  <Typography sx={{ fontWeight: 700 }}>{item.tipoNombre}</Typography>
                  <Typography>{item.valor}</Typography>
                </Box>
                <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                  <Chip size="small" variant="outlined" label={item.alcanceUnicidad} />
                  <StatusChip value={item.tipoEstado} />
                </Stack>
              </Stack>
              {!item.vigenteHasta && canUpdate && onCommand && (
                <Stack direction="row" sx={{ gap: 1, mt: 1.5 }}>
                  <Button
                    size="small"
                    startIcon={<Edit />}
                    onClick={() => onCommand('reemplazar', item)}
                  >
                    Reemplazar
                  </Button>
                  <Button
                    size="small"
                    color="warning"
                    startIcon={<History />}
                    onClick={() => onCommand('cerrar', item)}
                  >
                    Cerrar vigencia
                  </Button>
                </Stack>
              )}
              <Divider sx={{ my: 1.5 }} />
              <Typography variant="body2" color="text.secondary">
                Desde: {formatInstant(item.vigenteDesde)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Hasta: {formatInstant(item.vigenteHasta)}
              </Typography>
            </CardContent>
          </Card>
        ))
      )}
    </Stack>
  );
}

export default function BienDetailPage(): React.JSX.Element {
  const navigate = useNavigate();
  const { bienId: routeBienId } = useParams();
  const bienId = Number(routeBienId);
  const validId = Number.isInteger(bienId) && bienId > 0;
  const [tab, setTab] = useState(0);
  const [editing, setEditing] = useState(false);
  const [identifierCommand, setIdentifierCommand] = useState<{
    kind: IdentifierCommandKind;
    item?: IdentificadorBien;
  } | null>(null);
  const permissions = useInventoryPermissions();
  const queryClient = useQueryClient();

  const bien = useQuery({
    queryKey: inventarioKeys.bien(validId ? bienId : 0),
    queryFn: ({ signal }) => inventarioApi.bien(bienId, signal),
    enabled: permissions.bienesConsultar && validId,
  });

  const configuration = useQuery({
    queryKey: inventarioKeys.caracteristicas(bien.data?.tipoId ?? 0),
    queryFn: ({ signal }) => inventarioApi.caracteristicas(bien.data!.tipoId, signal),
    enabled: permissions.bienesConsultar && Boolean(bien.data),
  });

  const identifiers = useQuery({
    queryKey: inventarioKeys.identificadores(validId ? bienId : 0),
    queryFn: ({ signal }) => inventarioApi.identificadores(bienId, signal),
    enabled: permissions.identificadoresConsultar && validId && tab === 2,
  });
  const assignments = useQuery({
    queryKey: inventarioKeys.asignaciones(validId ? bienId : 0),
    queryFn: ({ signal }) => inventarioApi.asignaciones(bienId, signal),
    enabled:
      permissions.asignacionesConsultar &&
      validId &&
      (tab === 3 || (tab === 4 && permissions.movimientosConsultar)),
  });
  const update = useMutation({
    mutationFn: (input: CrearBienInput) => {
      return inventarioApi.actualizarBien(bienId, {
        tipoId: input.tipoId,
        marcaId: input.marcaId ?? null,
        modeloId: input.modeloId ?? null,
        descripcionInstitucional: input.descripcionInstitucional,
        color: input.color ?? null,
        fechaAdquisicion: input.fechaAdquisicion ?? null,
        condicion: input.condicion,
        estadoTecnico: input.estadoTecnico,
        observaciones: input.observaciones ?? null,
        caracteristicas: input.caracteristicas ?? [],
        version: bien.data!.version,
      });
    },
    onSuccess: async () => {
      setEditing(false);
      await queryClient.invalidateQueries({ queryKey: inventarioKeys.bien(bienId) });
      await queryClient.invalidateQueries({ queryKey: ['inventario', 'bienes'] });
    },
  });
  const validate = useMutation({
    mutationFn: () => inventarioApi.validarBien(bienId, bien.data!.version),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: inventarioKeys.bien(bienId) });
      await queryClient.invalidateQueries({ queryKey: ['inventario', 'bienes'] });
    },
  });
  const identifierMutation = useMutation({
    mutationFn: ({
      command,
      values,
    }: {
      command: NonNullable<typeof identifierCommand>;
      values: IdentifierCommandValues;
    }) => {
      const date = toIsoWithZone(values.fecha);
      if (command.kind === 'abrir') {
        return inventarioApi.abrirIdentificador(bienId, {
          tipoIdentificadorBienId: values.tipoId!,
          valor: values.valor.trim(),
          vigenteDesde: date,
          ...(values.periodoAnual ? { periodoAnual: values.periodoAnual } : {}),
        });
      }
      if (!command.item) throw new Error('El identificador vigente ya no está disponible.');
      if (command.kind === 'cerrar') {
        return inventarioApi.cerrarIdentificador(bienId, command.item.identificadorId, {
          version: command.item.version,
          fechaCierre: date,
        });
      }
      return inventarioApi.reemplazarIdentificador(bienId, command.item.identificadorId, {
        version: command.item.version,
        valor: values.valor.trim(),
        fechaEfectiva: date,
      });
    },
    onSuccess: async () => {
      setIdentifierCommand(null);
      await queryClient.invalidateQueries({ queryKey: inventarioKeys.identificadores(bienId) });
    },
  });

  if (!permissions.bienesConsultar) {
    return <ErrorState error={new ApiError(403, 'No tienes permiso para consultar Bienes.')} />;
  }
  if (!validId) return <ErrorState error={new ApiError(404, 'El Bien no existe.')} />;
  if (bien.isLoading) return <LoadingState />;
  if (bien.isError) return <ErrorState error={bien.error} onRetry={() => void bien.refetch()} />;
  if (!bien.data) return <ErrorState error={new ApiError(404, 'El Bien no existe.')} />;

  const currentIdentifiers = (identifiers.data ?? []).filter((item) => item.vigenteHasta === null);
  const historicalIdentifiers = (identifiers.data ?? []).filter(
    (item) => item.vigenteHasta !== null,
  );

  return (
    <Stack spacing={2.25} sx={{ pb: 1 }}>
      {validate.error instanceof Error && (
        <Alert severity="error" onClose={() => validate.reset()}>
          {validate.error.message}
        </Alert>
      )}
      <Box>
        <Breadcrumbs aria-label="Ruta de navegación" sx={{ mb: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Inventario
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Bienes tecnológicos
          </Typography>
          <Typography variant="body2" color="text.primary">
            Detalle
          </Typography>
        </Breadcrumbs>
        <Button startIcon={<ArrowBack />} onClick={() => void navigate('/inventario/bienes')}>
          Volver al listado
        </Button>
      </Box>

      <Card
        variant="outlined"
        sx={{ borderColor: 'divider', boxShadow: '0 2px 8px rgba(7, 89, 133, 0.05)' }}
      >
        <CardContent sx={{ p: { xs: 2, sm: 2.5 }, '&:last-child': { pb: { xs: 2, sm: 2.5 } } }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h5" sx={{ color: 'primary.dark', fontWeight: 800 }}>
                {bien.data.descripcionInstitucional}
              </Typography>
              <Stack
                direction="row"
                spacing={0.75}
                useFlexGap
                sx={{ mt: 1, alignItems: 'center', flexWrap: 'wrap' }}
              >
                <Typography variant="body2" color="text.secondary">
                  ID del bien: {bien.data.bienId}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  •
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Marca: {bien.data.marcaNombre ?? '—'}
                </Typography>
                <Chip
                  size="small"
                  label={bien.data.tipoNombre}
                  sx={{ bgcolor: 'rgba(10, 111, 174, 0.10)', color: 'primary.dark' }}
                />
                {bien.data.color && (
                  <Chip size="small" label={bien.data.color} variant="outlined" />
                )}
              </Stack>
            </Box>
            {permissions.bienesActualizar && (
              <Stack direction="row" spacing={1}>
                {bien.data.estadoValidacion === 'PENDIENTE_VALIDACION' && (
                  <Button
                    variant="outlined"
                    color="success"
                    startIcon={<CheckCircleOutlined />}
                    disabled={validate.isPending}
                    onClick={() => validate.mutate()}
                  >
                    {validate.isPending ? 'Validando...' : 'Validar bien'}
                  </Button>
                )}
                <Button variant="contained" startIcon={<Edit />} onClick={() => setEditing(true)}>
                  Editar
                </Button>
              </Stack>
            )}
          </Stack>
        </CardContent>
      </Card>

      <Box
        sx={{
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
          borderRadius: 1.5,
        }}
      >
        <Tabs
          value={tab}
          onChange={(_, value: number) => setTab(value)}
          variant="scrollable"
          allowScrollButtonsMobile
          aria-label="Detalle del Bien tecnológico"
          sx={{
            minHeight: 44,
            px: 1,
            '& .MuiTab-root': { minHeight: 44, py: 1, textTransform: 'none', fontWeight: 700 },
          }}
        >
          <Tab label="Resumen" />
          <Tab label="Características" />
          <Tab label="Identificadores" />
          <Tab label="Asignación" />
          <Tab label="Movimientos" />
        </Tabs>
      </Box>

      {tab === 0 ? (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.6fr) minmax(260px, 0.9fr)' },
            gap: 2,
          }}
        >
          <Card variant="outlined">
            <CardContent sx={{ p: { xs: 2, sm: 2.5 }, '&:last-child': { pb: { xs: 2, sm: 2.5 } } }}>
              <Typography variant="h6" sx={{ color: 'primary.dark', fontWeight: 800, mb: 2 }}>
                Información general
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                  gap: 2,
                }}
              >
                <DetailField label="Tipo" value={<Typography>{bien.data.tipoNombre}</Typography>} />
                <DetailField
                  label="Marca"
                  value={<Typography>{bien.data.marcaNombre ?? '—'}</Typography>}
                />
                <DetailField
                  label="Modelo"
                  value={<Typography>{bien.data.modeloDenominacion ?? '—'}</Typography>}
                />
                <DetailField
                  label="Color"
                  value={<Typography>{bien.data.color ?? '—'}</Typography>}
                />
                <DetailField
                  label="Observaciones"
                  value={<Typography>{bien.data.observaciones ?? '—'}</Typography>}
                />
              </Box>
            </CardContent>
          </Card>
          <Stack spacing={2}>
            <Card variant="outlined">
              <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                <Typography variant="h6" sx={{ color: 'primary.dark', fontWeight: 800, mb: 1.5 }}>
                  Estado
                </Typography>
                <Stack spacing={1.25}>
                  <DetailField
                    label="Condición"
                    value={<StatusChip value={bien.data.condicion} />}
                  />
                  <DetailField
                    label="Estado técnico"
                    value={<StatusChip value={bien.data.estadoTecnico} />}
                  />
                  <DetailField
                    label="Estado patrimonial"
                    value={<StatusChip value={bien.data.estadoPatrimonial} />}
                  />
                  <DetailField
                    label="Estado de validación"
                    value={<StatusChip value={bien.data.estadoValidacion} />}
                  />
                </Stack>
              </CardContent>
            </Card>
            <Card variant="outlined">
              <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                <Typography variant="h6" sx={{ color: 'primary.dark', fontWeight: 800, mb: 1.5 }}>
                  Adquisición
                </Typography>
                <DetailField
                  label="Fecha de adquisición"
                  value={<Typography>{formatCivilDate(bien.data.fechaAdquisicion)}</Typography>}
                />
              </CardContent>
            </Card>
          </Stack>
        </Box>
      ) : null}

      {tab === 1 ? (
        configuration.isLoading ? (
          <LoadingState />
        ) : configuration.isError ? (
          <ErrorState error={configuration.error} onRetry={() => void configuration.refetch()} />
        ) : (
          <Characteristics
            values={bien.data.caracteristicas}
            configuration={configuration.data ?? []}
          />
        )
      ) : null}

      {tab === 2 ? (
        !permissions.identificadoresConsultar ? (
          <Alert severity="info">No tienes acceso a los identificadores de este Bien.</Alert>
        ) : identifiers.isLoading ? (
          <LoadingState />
        ) : identifiers.isError ? (
          <ErrorState error={identifiers.error} onRetry={() => void identifiers.refetch()} />
        ) : (
          <Stack spacing={3}>
            {permissions.identificadoresCrear && (
              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  variant="contained"
                  startIcon={<Add />}
                  onClick={() => setIdentifierCommand({ kind: 'abrir' })}
                >
                  Agregar identificador
                </Button>
              </Box>
            )}
            <IdentifierGroup
              title="Vigentes"
              items={currentIdentifiers}
              empty="No hay identificadores vigentes."
              canUpdate={permissions.identificadoresActualizar}
              onCommand={(kind, item) => setIdentifierCommand({ kind, item })}
            />
            <IdentifierGroup
              title="Historial"
              items={historicalIdentifiers}
              empty="No hay identificadores históricos."
            />
          </Stack>
        )
      ) : null}

      {tab === 3 ? (
        !permissions.asignacionesConsultar ? (
          <Alert severity="info">No tienes acceso a las asignaciones de este Bien.</Alert>
        ) : (
          <AssignmentsPanel
            bienId={bienId}
            canCreate={permissions.asignacionesCrear}
            canUpdate={permissions.asignacionesActualizar}
            canSelectOrganization={permissions.organizacionConsultar}
          />
        )
      ) : null}

      {tab === 4 ? (
        !permissions.movimientosConsultar ? (
          <Alert severity="info">No tienes acceso a los movimientos de este Bien.</Alert>
        ) : assignments.isLoading && permissions.asignacionesConsultar ? (
          <LoadingState />
        ) : (
          <MovementsPanel
            bienId={bienId}
            assignment={assignments.data?.actual ?? null}
            canCreateAssignment={permissions.asignacionesCrear}
            canUpdateAssignment={permissions.asignacionesActualizar}
            canRegister={permissions.movimientosRegistrar}
            canSelectOrganization={permissions.organizacionConsultar}
          />
        )
      ) : null}

      <BienFormDialog
        open={editing}
        item={bien.data}
        pending={update.isPending}
        error={update.error instanceof Error ? update.error.message : undefined}
        onClose={() => {
          update.reset();
          setEditing(false);
        }}
        onSubmit={(input) => update.mutate(input)}
      />
      {identifierCommand && (
        <IdentifierCommandDialog
          open
          kind={identifierCommand.kind}
          pending={identifierMutation.isPending}
          error={
            identifierMutation.error instanceof Error ? identifierMutation.error.message : undefined
          }
          onClose={() => {
            identifierMutation.reset();
            setIdentifierCommand(null);
          }}
          onSubmit={(values) => identifierMutation.mutate({ command: identifierCommand, values })}
        />
      )}
    </Stack>
  );
}
