import {
  Add,
  AccountTreeOutlined,
  BusinessOutlined,
  EditOutlined,
  LocationOnOutlined,
  MoreVert,
} from '@mui/icons-material';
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
  IconButton,
  Menu,
  MenuItem,
  Pagination,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ApiError } from '../../../shared/api/http-client';
import { organizacionApi } from '../api/organizacion-api';
import { organizacionKeys } from '../api/organizacion-query-keys';
import { CommandDialog } from '../components/command-dialog';
import { EntityFormDialog } from '../components/entity-form-dialog';
import { EmptyState, ErrorState, LoadingState } from '../components/page-state';
import { OrganizationChart } from '../components/organization-chart';
import { OrganizationTree } from '../components/organization-tree';
import { RemoteOrganizationSelector } from '../components/remote-organization-selector';
import { FunctionPeopleDialog } from '../components/function-people-dialog';
import { useOrganizationPermissions } from '../hooks/use-organization-permissions';
import {
  funcionSchema,
  type FuncionForm,
  type UbicacionForm,
  type UnidadForm,
  ubicacionSchema,
  unidadSchema,
} from '../schemas/organization-schemas';
import type { Funcion, Ubicacion, Unidad } from '../types/organizacion';
import { isVersionConflict, organizationError } from '../utils/errors';

type Kind = 'unidad' | 'ubicacion' | 'funcion';
type Entity = Unidad | Ubicacion | Funcion;
type EntityPage = {
  items: Entity[];
  pagination: { page: number; pageSize: number; totalItems: number; totalPages: number };
};

const config = {
  unidad: {
    title: 'Unidades organizacionales',
    singular: 'Unidad organizacional',
    empty: 'No se encontraron Unidades organizacionales con ese criterio de búsqueda.',
    initialEmpty: 'Aún no hay Unidades organizacionales registradas.',
  },
  ubicacion: {
    title: 'Ubicaciones físicas',
    singular: 'Ubicación física',
    empty: 'No se encontraron Ubicaciones físicas con ese criterio de búsqueda.',
    initialEmpty: 'Aún no hay Ubicaciones físicas registradas.',
  },
  funcion: {
    title: 'Funciones institucionales',
    singular: 'Función institucional',
    empty: 'No se encontraron Funciones institucionales con ese criterio de búsqueda.',
    initialEmpty: 'Aún no hay Funciones institucionales registradas.',
  },
} as const;

const idOf = (kind: Kind, item: Entity) =>
  kind === 'unidad'
    ? (item as Unidad).unidadId
    : kind === 'ubicacion'
      ? (item as Ubicacion).ubicacionId
      : (item as Funcion).funcionId;

const nameOf = (kind: Kind, item: Entity) =>
  kind === 'unidad'
    ? (item as Unidad).nombreOficial
    : kind === 'ubicacion'
      ? (item as Ubicacion).nombre
      : (item as Funcion).nombre;

const iconFor = (kind: Kind): React.JSX.Element =>
  kind === 'unidad' ? (
    <BusinessOutlined />
  ) : kind === 'ubicacion' ? (
    <LocationOnOutlined />
  ) : (
    <AccountTreeOutlined />
  );

export default function CatalogPage({ kind }: { kind: Kind }): React.JSX.Element {
  const [params, setParams] = useSearchParams();
  const page = Number(params.get('page') ?? 1);
  const search = params.get('q') ?? '';
  const pageSize = Number(params.get('pageSize') ?? 25);
  const [draft, setDraft] = useState(search);
  const [tab, setTab] = useState(0);
  const [editing, setEditing] = useState<Entity | null | undefined>();
  const [menu, setMenu] = useState<{ anchor: HTMLElement; item: Entity }>();
  const [confirm, setConfirm] = useState<Entity>();
  const [peopleFunction, setPeopleFunction] = useState<Funcion>();
  const [parentTarget, setParentTarget] = useState<{ item: Entity }>();
  const [newParentId, setNewParentId] = useState('');
  const [aliasTarget, setAliasTarget] = useState<Unidad>();
  const [newAlias, setNewAlias] = useState('');

  const permissions = useOrganizationPermissions();
  const canEdit = permissions.estructura;
  const qc = useQueryClient();

  const listKey =
    kind === 'unidad'
      ? organizacionKeys.unidades(page, pageSize, search)
      : kind === 'ubicacion'
        ? organizacionKeys.ubicaciones(page, pageSize, search)
        : organizacionKeys.funciones(page, pageSize, search);

  const list = useQuery<EntityPage>({
    queryKey: listKey,
    queryFn: async ({ signal }) =>
      kind === 'unidad'
        ? (organizacionApi.unidades(page, pageSize, search, signal) as Promise<EntityPage>)
        : kind === 'ubicacion'
          ? (organizacionApi.ubicaciones(page, pageSize, search, signal) as Promise<EntityPage>)
          : (organizacionApi.funciones(page, pageSize, search, signal) as Promise<EntityPage>),
    enabled: permissions.consultar,
  });

  const tree = useQuery<Entity[]>({
    queryKey:
      kind === 'unidad' ? organizacionKeys.arbolUnidades : organizacionKeys.arbolUbicaciones,
    queryFn: async ({ signal }) =>
      kind === 'unidad'
        ? (organizacionApi.arbolUnidades(signal) as Promise<Entity[]>)
        : (organizacionApi.arbolUbicaciones(signal) as Promise<Entity[]>),
    enabled: permissions.consultar && kind !== 'funcion' && tab > 0,
  });

  const mutation = useMutation({
    mutationFn: async (values: UnidadForm | UbicacionForm | FuncionForm) => {
      if (kind === 'unidad') {
        const v = values as UnidadForm;
        return editing
          ? organizacionApi.editarUnidad((editing as Unidad).unidadId, {
              version: editing.version,
              nombreOficial: v.nombre,
              tipoUnidad: v.tipo || null,
              criticidadConfigurada: v.criticidad || null,
              observaciones: v.observaciones || null,
            })
          : organizacionApi.crearUnidad({
              nombreOficial: v.nombre,
              ...(v.padreId ? { unidadPadreId: v.padreId } : {}),
              ...(v.tipo ? { tipoUnidad: v.tipo } : {}),
              criticidadConfigurada: v.criticidad || null,
              ...(v.observaciones ? { observaciones: v.observaciones } : {}),
            });
      }
      if (kind === 'ubicacion') {
        const v = values as UbicacionForm;
        return editing
          ? organizacionApi.editarUbicacion((editing as Ubicacion).ubicacionId, {
              version: editing.version,
              nombre: v.nombre,
              tipoUbicacion: v.tipo,
              observaciones: v.observaciones || null,
            })
          : organizacionApi.crearUbicacion({
              nombre: v.nombre,
              tipoUbicacion: v.tipo,
              ...(v.padreId ? { ubicacionPadreId: v.padreId } : {}),
              ...(v.observaciones ? { observaciones: v.observaciones } : {}),
            });
      }
      const v = values as FuncionForm;
      return editing
        ? organizacionApi.editarFuncion((editing as Funcion).funcionId, {
            version: editing.version,
            nombre: v.nombre,
            descripcion: v.descripcion || null,
          })
        : organizacionApi.crearFuncion({
            codigo: v.codigo.toUpperCase(),
            nombre: v.nombre,
            ...(v.descripcion ? { descripcion: v.descripcion } : {}),
          });
    },
    onSuccess: async () => {
      setEditing(undefined);
      await qc.invalidateQueries({ queryKey: organizacionKeys.all });
    },
    onError: async (error) => {
      if (isVersionConflict(error)) await qc.invalidateQueries({ queryKey: organizacionKeys.all });
    },
  });

  const stateMutation = useMutation<Entity, Error, Entity>({
    mutationFn: async (item) =>
      kind === 'unidad'
        ? organizacionApi.estadoUnidad(
            (item as Unidad).unidadId,
            item.version,
            item.estado !== 'ACTIVA',
          )
        : kind === 'ubicacion'
          ? organizacionApi.estadoUbicacion(
              (item as Ubicacion).ubicacionId,
              item.version,
              item.estado !== 'ACTIVA',
            )
          : organizacionApi.estadoFuncion(
              (item as Funcion).funcionId,
              item.version,
              item.estado !== 'ACTIVA',
            ),
    onSuccess: async () => {
      setConfirm(undefined);
      await qc.invalidateQueries({ queryKey: organizacionKeys.all });
    },
  });

  const parentMutation = useMutation({
    mutationFn: async () => {
      if (!parentTarget) throw new Error('Operación incompleta.');
      const parentId = newParentId ? Number(newParentId) : null;
      return kind === 'unidad'
        ? organizacionApi.cambiarPadreUnidad(
            (parentTarget.item as Unidad).unidadId,
            parentTarget.item.version,
            parentId,
          )
        : organizacionApi.cambiarPadreUbicacion(
            (parentTarget.item as Ubicacion).ubicacionId,
            parentTarget.item.version,
            parentId,
          );
    },
    onSuccess: async () => {
      setParentTarget(undefined);
      setNewParentId('');
      await qc.invalidateQueries({ queryKey: organizacionKeys.all });
    },
    onError: async (error) => {
      if (isVersionConflict(error)) await qc.invalidateQueries({ queryKey: organizacionKeys.all });
    },
  });

  const aliasList = useQuery({
    queryKey: ['organizacion', 'unidades', aliasTarget?.unidadId, 'aliases'],
    queryFn: ({ signal }) => organizacionApi.aliases(aliasTarget!.unidadId, signal),
    enabled: Boolean(aliasTarget),
  });

  const aliasMutation = useMutation({
    mutationFn: async (aliasText: string) => {
      if (!aliasTarget) throw new Error('Unidad no seleccionada');
      return organizacionApi.crearAlias(aliasTarget.unidadId, aliasText);
    },
    onSuccess: async () => {
      setNewAlias('');
      await qc.invalidateQueries({
        queryKey: ['organizacion', 'unidades', aliasTarget?.unidadId, 'aliases'],
      });
      await qc.invalidateQueries({ queryKey: organizacionKeys.all });
    },
  });

  if (!permissions.consultar) {
    return (
      <ErrorState error={new ApiError(403, 'No tienes permiso para consultar Organización.')} />
    );
  }

  const values =
    editing && kind === 'unidad'
      ? ({
          nombre: nameOf(kind, editing),
          tipo: (editing as Unidad).tipoUnidad ?? '',
          criticidad: (editing as Unidad).criticidadConfigurada ?? '',
          padreId: (editing as Unidad).unidadPadreId ?? null,
          observaciones: (editing as Unidad).observaciones ?? '',
        } satisfies UnidadForm)
      : editing && kind === 'ubicacion'
        ? ({
            nombre: nameOf(kind, editing),
            tipo: (editing as Ubicacion).tipoUbicacion,
            padreId: (editing as Ubicacion).ubicacionPadreId ?? null,
            observaciones: (editing as Ubicacion).observaciones ?? '',
          } satisfies UbicacionForm)
        : editing && kind === 'funcion'
          ? ({
              codigo: (editing as Funcion).codigo,
              nombre: nameOf(kind, editing),
              descripcion: (editing as Funcion).descripcion ?? '',
            } satisfies FuncionForm)
          : kind === 'unidad'
            ? ({
                nombre: '',
                tipo: '',
                criticidad: '',
                padreId: null,
                observaciones: '',
              } satisfies UnidadForm)
            : kind === 'ubicacion'
              ? ({
                  nombre: '',
                  tipo: 'SEDE' as const,
                  padreId: null,
                  observaciones: '',
                } satisfies UbicacionForm)
              : ({ codigo: '', nombre: '', descripcion: '' } satisfies FuncionForm);

  const fields =
    kind === 'unidad'
      ? [
          { name: 'nombre', label: 'Nombre oficial' },
          ...(editing === null
            ? [
                {
                  name: 'padreId',
                  label: 'Unidad padre (opcional)',
                  selectorKind: 'unidad' as const,
                },
              ]
            : []),
          { name: 'tipo', label: 'Tipo de unidad (abierto)' },
          { name: 'criticidad', label: 'Criticidad', options: ['', 'NORMAL', 'ALTA', 'CRITICA'] },
          { name: 'observaciones', label: 'Observaciones', multiline: true },
        ]
      : kind === 'ubicacion'
        ? [
            { name: 'nombre', label: 'Nombre' },
            ...(editing === null
              ? [
                  {
                    name: 'padreId',
                    label: 'Ubicación padre (opcional)',
                    selectorKind: 'ubicacion' as const,
                  },
                ]
              : []),
            {
              name: 'tipo',
              label: 'Tipo',
              options: ['SEDE', 'EDIFICIO', 'PABELLON', 'PISO', 'AMBIENTE'],
            },
            { name: 'observaciones', label: 'Observaciones', multiline: true },
          ]
        : [
            { name: 'codigo', label: 'Código', disabled: Boolean(editing) },
            { name: 'nombre', label: 'Nombre' },
            { name: 'descripcion', label: 'Descripción', multiline: true },
          ];

  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ justifyContent: 'space-between', gap: 2 }}
      >
        <Box>
          <Typography variant="h4">{config[kind].title}</Typography>
          {kind === 'funcion' && (
            <Typography color="text.secondary">
              Una función institucional no concede roles ni permisos del sistema.
            </Typography>
          )}
        </Box>
        {canEdit && (
          <Button startIcon={<Add />} variant="contained" onClick={() => setEditing(null)}>
            Nueva
          </Button>
        )}
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1 }}>
        <TextField
          label="Buscar"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          fullWidth
        />
        <Button
          variant="outlined"
          onClick={() =>
            setParams({ ...(draft ? { q: draft } : {}), page: '1', pageSize: String(pageSize) })
          }
        >
          Buscar
        </Button>
      </Stack>
      {kind !== 'funcion' && (
        <Tabs value={tab} onChange={(_, value: number) => setTab(value)}>
          <Tab label="Listado" />
          <Tab label="Árbol" icon={<AccountTreeOutlined />} iconPosition="start" />
          {kind === 'unidad' ? (
            <Tab label="Organigrama" icon={<AccountTreeOutlined />} iconPosition="start" />
          ) : null}
        </Tabs>
      )}
      {tab > 0 && kind !== 'funcion' ? (
        tree.isLoading ? (
          <LoadingState />
        ) : tree.isError ? (
          <ErrorState error={tree.error} />
        ) : (
          <Card variant="outlined">
            <CardContent>
              {kind === 'unidad' && tab === 2 ? (
                <OrganizationChart
                  nodes={(tree.data ?? []).map((item) => {
                    const unit = item as Unidad;
                    return {
                      id: unit.unidadId,
                      parentId: unit.unidadPadreId,
                      nombre: unit.nombreOficial,
                      estado: unit.estado,
                      tipo: unit.tipoUnidad,
                      criticidad: unit.criticidadConfigurada,
                    };
                  })}
                  canManage={canEdit}
                  onEdit={(node) => {
                    const unit = (tree.data ?? []).find(
                      (item) => (item as Unidad).unidadId === node.id,
                    ) as Unidad | undefined;
                    if (unit) setEditing(unit);
                  }}
                  onChangeParent={(node) => {
                    const unit = (tree.data ?? []).find(
                      (item) => (item as Unidad).unidadId === node.id,
                    ) as Unidad | undefined;
                    if (unit) {
                      setParentTarget({ item: unit });
                      setNewParentId(unit.unidadPadreId ? String(unit.unidadPadreId) : '');
                    }
                  }}
                  onChangeStatus={(node) => {
                    const unit = (tree.data ?? []).find(
                      (item) => (item as Unidad).unidadId === node.id,
                    );
                    if (unit) setConfirm(unit);
                  }}
                />
              ) : (
                <OrganizationTree
                  nodes={(tree.data ?? []).map((item) =>
                    kind === 'unidad'
                      ? {
                          id: (item as Unidad).unidadId,
                          parentId: (item as Unidad).unidadPadreId,
                          label: (item as Unidad).nombreOficial,
                          detail: (item as Unidad).estado,
                        }
                      : {
                          id: (item as Ubicacion).ubicacionId,
                          parentId: (item as Ubicacion).ubicacionPadreId,
                          label: (item as Ubicacion).nombre,
                          detail: (item as Ubicacion).tipoUbicacion,
                        },
                  )}
                />
              )}
            </CardContent>
          </Card>
        )
      ) : list.isLoading ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState error={list.error} />
      ) : !list.data?.items.length ? (
        <EmptyState
          message={search ? config[kind].empty : config[kind].initialEmpty}
          action={
            !search && canEdit ? (
              <Button variant="contained" startIcon={<Add />} onClick={() => setEditing(null)}>
                Crear primera {config[kind].singular.toLowerCase()}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Stack spacing={1}>
          {list.data.items.map((item) => {
            const active = item.estado === 'ACTIVA';
            return (
              <Card
                key={idOf(kind, item)}
                variant="outlined"
                sx={{
                  borderLeft: 4,
                  borderLeftColor: active ? 'success.main' : '#9AA7B1',
                  boxShadow: '0 2px 7px rgba(7, 52, 82, .035)',
                  transition:
                    'border-color 160ms ease, box-shadow 160ms ease, transform 160ms ease',
                  '&:hover': {
                    boxShadow: '0 9px 20px rgba(7, 52, 82, .09)',
                    transform: 'translateX(2px)',
                  },
                }}
              >
                <CardContent sx={{ py: 1.65, '&:last-child': { pb: 1.65 } }}>
                  <Stack direction="row" sx={{ alignItems: 'center', gap: { xs: 1.25, sm: 2 } }}>
                    <Box
                      sx={{
                        display: { xs: 'none', sm: 'grid' },
                        placeItems: 'center',
                        flex: '0 0 auto',
                        width: 42,
                        height: 42,
                        borderRadius: 2,
                        color: active ? 'success.dark' : 'text.secondary',
                        backgroundColor: active ? 'rgba(46, 125, 50, .10)' : '#EEF1F3',
                      }}
                    >
                      {iconFor(kind)}
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 800, letterSpacing: '.01em' }}>
                        {nameOf(kind, item)}
                      </Typography>
                      <Stack direction="row" sx={{ gap: 0.75, mt: 0.85, flexWrap: 'wrap' }}>
                        <Chip
                          size="small"
                          label={item.estado}
                          color={active ? 'success' : 'default'}
                          sx={
                            active
                              ? { fontWeight: 700 }
                              : { bgcolor: '#E8EDF0', color: '#52616C', fontWeight: 700 }
                          }
                        />
                        {kind === 'unidad' && (
                          <Chip
                            size="small"
                            variant="outlined"
                            label={(item as Unidad).criticidadConfigurada ?? 'Criticidad heredada'}
                          />
                        )}
                        {kind === 'ubicacion' && (
                          <Chip
                            size="small"
                            variant="outlined"
                            label={(item as Ubicacion).tipoUbicacion}
                          />
                        )}
                        {kind === 'funcion' && (
                          <Chip size="small" variant="outlined" label={(item as Funcion).codigo} />
                        )}
                      </Stack>
                    </Box>
                    {(canEdit || kind === 'funcion') && (
                      <IconButton
                        aria-label={`Acciones de ${nameOf(kind, item)}`}
                        onClick={(e) => setMenu({ anchor: e.currentTarget, item })}
                      >
                        <MoreVert />
                      </IconButton>
                    )}
                  </Stack>
                </CardContent>
              </Card>
            );
          })}
          <Pagination
            page={page}
            count={Math.max(1, list.data.pagination.totalPages)}
            onChange={(_, value) =>
              setParams({
                ...(search ? { q: search } : {}),
                page: String(value),
                pageSize: String(pageSize),
              })
            }
          />
        </Stack>
      )}

      <Menu open={Boolean(menu)} anchorEl={menu?.anchor} onClose={() => setMenu(undefined)}>
        {canEdit && (
          <MenuItem
            onClick={() => {
              setEditing(menu?.item);
              setMenu(undefined);
            }}
          >
            <EditOutlined fontSize="small" sx={{ mr: 1 }} />
            Editar
          </MenuItem>
        )}
        {canEdit && kind !== 'funcion' && (
          <MenuItem
            onClick={() => {
              if (menu) {
                setParentTarget({ item: menu.item });
                const currentParent =
                  kind === 'unidad'
                    ? (menu.item as Unidad).unidadPadreId
                    : (menu.item as Ubicacion).ubicacionPadreId;
                setNewParentId(currentParent ? String(currentParent) : '');
              }
              setMenu(undefined);
            }}
          >
            Cambiar padre
          </MenuItem>
        )}
        {canEdit && kind === 'unidad' && (
          <MenuItem
            onClick={() => {
              if (menu) setAliasTarget(menu.item as Unidad);
              setMenu(undefined);
            }}
          >
            Aliases de unidad
          </MenuItem>
        )}
        {kind === 'funcion' && (
          <MenuItem
            onClick={() => {
              if (menu) setPeopleFunction(menu.item as Funcion);
              setMenu(undefined);
            }}
          >
            Personas asociadas
          </MenuItem>
        )}
        {canEdit && (
          <MenuItem
            onClick={() => {
              setConfirm(menu?.item);
              setMenu(undefined);
            }}
          >
            {menu?.item.estado === 'ACTIVA' ? 'Inactivar' : 'Activar'}
          </MenuItem>
        )}
      </Menu>

      <FunctionPeopleDialog funcion={peopleFunction} onClose={() => setPeopleFunction(undefined)} />

      {/* Diálogo dedicado para cambiar padre */}
      <Dialog
        open={Boolean(parentTarget)}
        onClose={() => !parentMutation.isPending && setParentTarget(undefined)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          Cambiar elemento padre: {parentTarget ? nameOf(kind, parentTarget.item) : ''}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {parentMutation.error && (
              <Alert severity="error">{organizationError(parentMutation.error)}</Alert>
            )}
            {parentTarget && (
              <RemoteOrganizationSelector
                kind={kind === 'unidad' ? 'unidad' : 'ubicacion'}
                label="Nuevo padre"
                value={newParentId ? Number(newParentId) : null}
                excludeId={idOf(kind, parentTarget.item)}
                allowRoot
                onChange={(id) => setNewParentId(id === null ? '' : String(id))}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={parentMutation.isPending} onClick={() => setParentTarget(undefined)}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            disabled={parentMutation.isPending}
            onClick={() => parentMutation.mutate()}
          >
            Confirmar cambio de padre
          </Button>
        </DialogActions>
      </Dialog>

      {/* Diálogo dedicado para Aliases históricos de Unidad */}
      <Dialog
        open={Boolean(aliasTarget)}
        onClose={() => !aliasMutation.isPending && setAliasTarget(undefined)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Aliases de {aliasTarget?.nombreOficial}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Los alias históricos identifican denominaciones anteriores de la Unidad. No se pueden
              editar ni eliminar una vez registrados.
            </Typography>

            {aliasMutation.error && (
              <Alert severity="error">{organizationError(aliasMutation.error)}</Alert>
            )}

            <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
              <TextField
                label="Nuevo alias"
                size="small"
                fullWidth
                value={newAlias}
                disabled={aliasMutation.isPending}
                onChange={(e) => setNewAlias(e.target.value)}
                helperText="Presiona registrar para guardar el alias en el historial."
              />
              <Button
                variant="contained"
                disabled={!newAlias.trim() || aliasMutation.isPending}
                onClick={() => aliasMutation.mutate(newAlias.trim())}
                sx={{ height: 40 }}
              >
                Registrar
              </Button>
            </Stack>

            <Typography variant="subtitle2" sx={{ mt: 1 }}>
              Aliases registrados:
            </Typography>

            {aliasList.isLoading ? (
              <LoadingState />
            ) : aliasList.isError ? (
              <ErrorState error={aliasList.error} />
            ) : !aliasList.data?.length ? (
              <EmptyState message="La Unidad todavía no tiene aliases." />
            ) : (
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                {aliasList.data.map((item) => (
                  <Chip key={item.aliasId} label={item.alias} variant="outlined" />
                ))}
              </Stack>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAliasTarget(undefined)}>Cerrar</Button>
        </DialogActions>
      </Dialog>

      {editing !== undefined && (
        <EntityFormDialog
          open
          title={`${editing ? 'Editar' : 'Crear'} ${config[kind].singular.toLowerCase()}`}
          schema={
            kind === 'unidad'
              ? unidadSchema
              : kind === 'ubicacion'
                ? ubicacionSchema
                : funcionSchema
          }
          defaults={values}
          fields={fields}
          error={mutation.error ? organizationError(mutation.error) : undefined}
          pending={mutation.isPending}
          onClose={() => setEditing(undefined)}
          onSubmit={(data) => mutation.mutate(data as UnidadForm | UbicacionForm | FuncionForm)}
        />
      )}

      <CommandDialog
        open={Boolean(confirm)}
        title={`${confirm?.estado === 'ACTIVA' ? 'Inactivar' : 'Activar'} ${config[kind].singular.toLowerCase()}`}
        itemName={confirm ? nameOf(kind, confirm) : undefined}
        description={
          confirm?.estado === 'ACTIVA'
            ? '¿Deseas inactivar este registro? No se puede inactivar mientras conserve dependientes o relaciones activas.'
            : '¿Deseas activar este registro para su uso en el sistema?'
        }
        confirmLabel={confirm?.estado === 'ACTIVA' ? 'Inactivar' : 'Activar'}
        color={confirm?.estado === 'ACTIVA' ? 'error' : 'primary'}
        error={stateMutation.error ? organizationError(stateMutation.error) : undefined}
        pending={stateMutation.isPending}
        onClose={() => {
          stateMutation.reset();
          setConfirm(undefined);
        }}
        onConfirm={() => {
          if (confirm) stateMutation.mutate(confirm);
        }}
      />
    </Stack>
  );
}
