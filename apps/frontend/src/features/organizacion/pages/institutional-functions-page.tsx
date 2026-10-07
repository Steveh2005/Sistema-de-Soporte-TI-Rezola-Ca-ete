import {
  AccountTreeOutlined,
  Add,
  EditOutlined,
  GroupsOutlined,
  InfoOutlined,
  MoreVert,
  OpenInNew,
  Search,
} from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  FormControl,
  IconButton,
  InputAdornment,
  Menu,
  MenuItem,
  Pagination,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../../../shared/api/http-client';
import { organizacionApi } from '../api/organizacion-api';
import { organizacionKeys } from '../api/organizacion-query-keys';
import { CommandDialog } from '../components/command-dialog';
import { EntityFormDialog } from '../components/entity-form-dialog';
import { EmptyState, ErrorState, LoadingState } from '../components/page-state';
import { useOrganizationPermissions } from '../hooks/use-organization-permissions';
import { funcionSchema, type FuncionForm } from '../schemas/organization-schemas';
import type { Funcion } from '../types/organizacion';
import { nowInLimaLocal, toIsoWithZone } from '../utils/dates';
import { isVersionConflict, organizationError } from '../utils/errors';

const surfaceSx = {
  borderColor: '#D8E2EA',
  borderRadius: 2.5,
  boxShadow: '0 2px 10px rgba(6, 70, 99, .055)',
  backgroundColor: 'common.white',
} as const;

function statusChip(functionItem: Funcion): React.JSX.Element {
  const active = functionItem.estado === 'ACTIVA';
  return (
    <Chip
      size="small"
      label={active ? 'Activa' : 'Inactiva'}
      color={active ? 'success' : 'default'}
      sx={active ? { fontWeight: 700 } : { bgcolor: '#E8EDF0', color: '#52616C', fontWeight: 700 }}
    />
  );
}

export default function InstitutionalFunctionsPage(): React.JSX.Element {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const page = Number(params.get('page') ?? 1);
  const pageSize = Number(params.get('pageSize') ?? 25);
  const search = params.get('q') ?? '';
  const [draft, setDraft] = useState(search);
  const [selectedId, setSelectedId] = useState<number>();
  const [editing, setEditing] = useState<Funcion | null | undefined>();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement>();
  const [confirm, setConfirm] = useState<Funcion>();
  const [instant] = useState(() => toIsoWithZone(nowInLimaLocal()));
  const permissions = useOrganizationPermissions();
  const canEdit = permissions.estructura;
  const queryClient = useQueryClient();

  const functions = useQuery({
    queryKey: organizacionKeys.funciones(page, pageSize, search),
    queryFn: ({ signal }) => organizacionApi.funciones(page, pageSize, search, signal),
    enabled: permissions.consultar,
  });
  const selected = useQuery({
    queryKey: organizacionKeys.funcion(selectedId ?? 0),
    queryFn: ({ signal }) => organizacionApi.funcion(selectedId!, signal),
    enabled: permissions.consultar && Boolean(selectedId),
  });
  const people = useQuery({
    queryKey: ['organizacion', 'funcion', selectedId, 'personas', instant, 1],
    queryFn: ({ signal }) => organizacionApi.personasFuncion(selectedId!, instant, 1, 25, signal),
    enabled: permissions.consultar && Boolean(selectedId),
  });
  const organizationHistories = useQueries({
    queries: (people.data?.items ?? []).map((person) => ({
      queryKey: [...organizacionKeys.persona(person.personaId), 'org'],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        organizacionApi.historialOrganizacion(person.personaId, signal),
      enabled: permissions.consultar,
      staleTime: 60_000,
    })),
  });
  const unitDetails = useQueries({
    queries: organizationHistories.map((history) => {
      const current = history.data?.find(
        (assignment) =>
          assignment.vigenteDesde <= instant &&
          (!assignment.vigenteHasta || instant < assignment.vigenteHasta),
      );
      return {
        queryKey: [...organizacionKeys.unidad(current?.unidadId ?? 0), 'display-name'],
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          organizacionApi.unidad(current!.unidadId, signal),
        enabled: permissions.consultar && Boolean(current),
        staleTime: 60_000,
      };
    }),
  });

  const save = useMutation({
    mutationFn: (values: FuncionForm) =>
      editing
        ? organizacionApi.editarFuncion(editing.funcionId, {
            version: editing.version,
            nombre: values.nombre,
            descripcion: values.descripcion || null,
          })
        : organizacionApi.crearFuncion({
            codigo: values.codigo.toUpperCase(),
            nombre: values.nombre,
            ...(values.descripcion ? { descripcion: values.descripcion } : {}),
          }),
    onSuccess: async () => {
      setEditing(undefined);
      await queryClient.invalidateQueries({ queryKey: organizacionKeys.all });
    },
    onError: async (error) => {
      if (isVersionConflict(error))
        await queryClient.invalidateQueries({ queryKey: organizacionKeys.all });
    },
  });
  const changeStatus = useMutation({
    mutationFn: (functionItem: Funcion) =>
      organizacionApi.estadoFuncion(
        functionItem.funcionId,
        functionItem.version,
        functionItem.estado !== 'ACTIVA',
      ),
    onSuccess: async () => {
      setConfirm(undefined);
      await queryClient.invalidateQueries({ queryKey: organizacionKeys.all });
    },
  });

  if (!permissions.consultar) {
    return (
      <ErrorState error={new ApiError(403, 'No tienes permiso para consultar Organización.')} />
    );
  }

  const selectFunction = (functionItem: Funcion) => setSelectedId(functionItem.funcionId);
  const submitSearch = () =>
    setParams({
      ...(draft.trim() ? { q: draft.trim() } : {}),
      page: '1',
      pageSize: String(pageSize),
    });
  const selectedFunction = selected.data;

  return (
    <Stack spacing={2.25} sx={{ maxWidth: 1440, mx: 'auto' }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ justifyContent: 'space-between', gap: 2 }}
      >
        <Box>
          <Typography variant="h4" sx={{ color: '#064663', fontWeight: 800 }}>
            Funciones institucionales
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Una función institucional no concede roles ni permisos del sistema.
          </Typography>
        </Box>
        {canEdit && (
          <Button variant="contained" startIcon={<Add />} onClick={() => setEditing(null)}>
            Nueva función
          </Button>
        )}
      </Stack>

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ alignItems: 'stretch' }}>
        <Card variant="outlined" sx={{ ...surfaceSx, width: { md: '40%' }, minWidth: 0 }}>
          <Stack spacing={1.5} sx={{ p: { xs: 1.5, sm: 2 } }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <TextField
                aria-label="Buscar función"
                placeholder="Buscar función"
                size="small"
                fullWidth
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') submitSearch();
                }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search />
                      </InputAdornment>
                    ),
                  },
                }}
              />
              <FormControl size="small" sx={{ minWidth: 155 }}>
                <Select
                  value="TODAS"
                  displayEmpty
                  aria-label="Estado: Todas"
                  onChange={() => undefined}
                >
                  <MenuItem value="TODAS">Estado: Todas</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            {functions.isLoading ? (
              <LoadingState />
            ) : functions.isError ? (
              <ErrorState error={functions.error} />
            ) : !functions.data?.items.length ? (
              <EmptyState
                message={
                  search
                    ? 'No se encontraron funciones con ese criterio de búsqueda.'
                    : 'Aún no hay funciones institucionales registradas.'
                }
              />
            ) : (
              <>
                <Stack spacing={0.75} role="listbox" aria-label="Funciones institucionales">
                  {functions.data.items.map((functionItem) => {
                    const isSelected = selectedId === functionItem.funcionId;
                    return (
                      <Box
                        key={functionItem.funcionId}
                        component="button"
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => selectFunction(functionItem)}
                        sx={{
                          appearance: 'none',
                          width: '100%',
                          cursor: 'pointer',
                          textAlign: 'left',
                          display: 'block',
                          border: '1px solid',
                          borderColor: isSelected ? '#075985' : '#D8E2EA',
                          borderLeft: '4px solid',
                          borderLeftColor: isSelected ? '#075985' : 'transparent',
                          borderRadius: 1.5,
                          bgcolor: isSelected ? '#EAF4F9' : 'common.white',
                          px: 1.5,
                          py: 1.25,
                          transition: 'background-color 150ms ease, border-color 150ms ease',
                          '&:hover': {
                            bgcolor: isSelected ? '#EAF4F9' : '#F3F7FA',
                            borderColor: '#9EC4D8',
                          },
                          '&:focus-visible': { outline: '3px solid #9EC4D8', outlineOffset: 2 },
                        }}
                      >
                        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                          <Box
                            sx={{
                              display: 'grid',
                              placeItems: 'center',
                              width: 34,
                              height: 34,
                              borderRadius: 1.25,
                              color: '#075985',
                              bgcolor: '#EAF4F9',
                              flex: '0 0 auto',
                            }}
                          >
                            <AccountTreeOutlined fontSize="small" />
                          </Box>
                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Typography noWrap sx={{ fontWeight: 750, color: '#064663' }}>
                              {functionItem.nombre}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              Código: {functionItem.codigo}
                            </Typography>
                          </Box>
                          {statusChip(functionItem)}
                        </Stack>
                      </Box>
                    );
                  })}
                </Stack>
                {functions.data.pagination.totalPages > 1 && (
                  <Pagination
                    page={page}
                    count={functions.data.pagination.totalPages}
                    onChange={(_, nextPage) =>
                      setParams({
                        ...(search ? { q: search } : {}),
                        page: String(nextPage),
                        pageSize: String(pageSize),
                      })
                    }
                    size="small"
                    sx={{ alignSelf: 'center' }}
                  />
                )}
              </>
            )}
          </Stack>
        </Card>

        <Card variant="outlined" sx={{ ...surfaceSx, flex: 1, minWidth: 0 }}>
          {!selectedId ? (
            <Box
              sx={{
                minHeight: 360,
                display: 'grid',
                placeItems: 'center',
                px: 3,
                textAlign: 'center',
              }}
            >
              <Stack spacing={1} sx={{ alignItems: 'center' }}>
                <AccountTreeOutlined sx={{ color: '#78909C', fontSize: 36 }} />
                <Typography color="text.secondary">
                  Selecciona una función para revisar su información
                </Typography>
              </Stack>
            </Box>
          ) : selected.isLoading ? (
            <LoadingState />
          ) : selected.isError || !selectedFunction ? (
            <Box sx={{ p: 2 }}>
              <ErrorState error={selected.error} />
            </Box>
          ) : (
            <Stack spacing={2.25} sx={{ p: { xs: 2, sm: 2.5 } }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
                sx={{ justifyContent: 'space-between' }}
              >
                <Stack direction="row" spacing={1.25} sx={{ alignItems: 'flex-start' }}>
                  <Box
                    sx={{
                      display: 'grid',
                      placeItems: 'center',
                      width: 42,
                      height: 42,
                      borderRadius: 1.5,
                      color: '#075985',
                      bgcolor: '#EAF4F9',
                      flex: '0 0 auto',
                    }}
                  >
                    <AccountTreeOutlined />
                  </Box>
                  <Box>
                    <Typography variant="h5" sx={{ color: '#064663', fontWeight: 800 }}>
                      {selectedFunction.nombre}
                    </Typography>
                    <Stack direction="row" spacing={0.75} sx={{ mt: 0.75, flexWrap: 'wrap' }}>
                      <Chip
                        size="small"
                        variant="outlined"
                        label={`Código: ${selectedFunction.codigo}`}
                      />
                      {statusChip(selectedFunction)}
                    </Stack>
                  </Box>
                </Stack>
                <Stack
                  direction="row"
                  spacing={0.5}
                  sx={{ alignSelf: { xs: 'flex-start', sm: 'center' } }}
                >
                  {canEdit && (
                    <Button
                      variant="outlined"
                      startIcon={<EditOutlined />}
                      onClick={() => setEditing(selectedFunction)}
                    >
                      Editar
                    </Button>
                  )}
                  <IconButton
                    aria-label="Más acciones de la función"
                    onClick={(event) => setMenuAnchor(event.currentTarget)}
                  >
                    <MoreVert />
                  </IconButton>
                </Stack>
              </Stack>

              <Box>
                <Typography
                  variant="subtitle2"
                  sx={{ color: '#064663', fontWeight: 800, mb: 0.75 }}
                >
                  Descripción
                </Typography>
                <Typography color="text.secondary">
                  {selectedFunction.descripcion || 'No se registró una descripción.'}
                </Typography>
              </Box>

              <Box sx={{ borderTop: '1px solid #D8E2EA', pt: 2 }}>
                <Typography
                  variant="subtitle2"
                  sx={{ color: '#064663', fontWeight: 800, mb: 1.25 }}
                >
                  Personas con esta función
                </Typography>
                {people.isLoading ? (
                  <LoadingState />
                ) : people.isError ? (
                  <ErrorState error={people.error} />
                ) : !people.data?.items.length ? (
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ alignItems: 'center', color: 'text.secondary', py: 1 }}
                  >
                    <GroupsOutlined />
                    <Typography>No hay personas asignadas.</Typography>
                  </Stack>
                ) : (
                  <Stack spacing={0.75}>
                    {people.data.items.map((person, index) => {
                      const unit = unitDetails[index]?.data;
                      return (
                        <Stack
                          key={person.personaId}
                          direction={{ xs: 'column', sm: 'row' }}
                          spacing={1}
                          sx={{
                            border: '1px solid #D8E2EA',
                            borderRadius: 1.5,
                            px: 1.25,
                            py: 1,
                            justifyContent: 'space-between',
                            alignItems: { sm: 'center' },
                          }}
                        >
                          <Box>
                            <Typography sx={{ fontWeight: 700 }}>
                              {person.nombres} {person.apellidos}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {unit?.nombreOficial ??
                                (organizationHistories[index]?.isLoading
                                  ? 'Cargando unidad…'
                                  : 'Sin unidad organizacional vigente')}
                            </Typography>
                          </Box>
                          <Button
                            size="small"
                            endIcon={<OpenInNew />}
                            onClick={() => navigate('/datos-maestros/organizacion/asignaciones')}
                          >
                            Ver detalle
                          </Button>
                        </Stack>
                      );
                    })}
                  </Stack>
                )}
              </Box>
            </Stack>
          )}
        </Card>
      </Stack>

      <Alert
        severity="info"
        icon={<InfoOutlined />}
        sx={{ border: '1px solid #D8E2EA', bgcolor: '#EEF6FA', color: '#064663' }}
      >
        Las funciones institucionales no reemplazan los roles ni permisos de acceso.
      </Alert>

      <Menu
        open={Boolean(menuAnchor)}
        anchorEl={menuAnchor}
        onClose={() => setMenuAnchor(undefined)}
      >
        {canEdit && selectedFunction && (
          <MenuItem
            onClick={() => {
              setEditing(selectedFunction);
              setMenuAnchor(undefined);
            }}
          >
            <EditOutlined fontSize="small" sx={{ mr: 1 }} />
            Editar
          </MenuItem>
        )}
        {canEdit && selectedFunction && (
          <MenuItem
            onClick={() => {
              setConfirm(selectedFunction);
              setMenuAnchor(undefined);
            }}
          >
            {selectedFunction.estado === 'ACTIVA' ? 'Inactivar' : 'Activar'}
          </MenuItem>
        )}
      </Menu>

      {editing !== undefined && (
        <EntityFormDialog
          open
          title={`${editing ? 'Editar' : 'Crear'} función institucional`}
          schema={funcionSchema}
          defaults={
            editing
              ? {
                  codigo: editing.codigo,
                  nombre: editing.nombre,
                  descripcion: editing.descripcion ?? '',
                }
              : { codigo: '', nombre: '', descripcion: '' }
          }
          fields={[
            { name: 'codigo', label: 'Código', disabled: Boolean(editing) },
            { name: 'nombre', label: 'Nombre' },
            { name: 'descripcion', label: 'Descripción', multiline: true },
          ]}
          error={save.error ? organizationError(save.error) : undefined}
          pending={save.isPending}
          onClose={() => setEditing(undefined)}
          onSubmit={(data) => save.mutate(data as FuncionForm)}
        />
      )}
      <CommandDialog
        open={Boolean(confirm)}
        title={`${confirm?.estado === 'ACTIVA' ? 'Inactivar' : 'Activar'} función institucional`}
        itemName={confirm?.nombre}
        description={
          confirm?.estado === 'ACTIVA'
            ? '¿Deseas inactivar esta función? No se puede inactivar mientras conserve asignaciones vigentes.'
            : '¿Deseas activar esta función para su uso institucional?'
        }
        confirmLabel={confirm?.estado === 'ACTIVA' ? 'Inactivar' : 'Activar'}
        color={confirm?.estado === 'ACTIVA' ? 'error' : 'primary'}
        error={changeStatus.error ? organizationError(changeStatus.error) : undefined}
        pending={changeStatus.isPending}
        onClose={() => {
          changeStatus.reset();
          setConfirm(undefined);
        }}
        onConfirm={() => {
          if (confirm) changeStatus.mutate(confirm);
        }}
      />
    </Stack>
  );
}
