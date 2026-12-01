import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Chip,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { AdminPanelSettings, Block, CheckCircleOutlined, Computer, Groups, History, LockReset, PersonAddAlt1, PersonOutlined, PowerSettingsNew, SaveOutlined, School, Search, Security, Visibility, AccountCircle, Business, BadgeOutlined, CalendarMonth } from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../../../shared/api/http-client';
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import { usuariosApi, type Cuenta, type Rol } from '../api/usuarios-api';
import { organizacionApi } from '../../organizacion/api/organizacion-api';
import { formatLima, nowInLimaLocal, toIsoWithZone } from '../../organizacion/utils/dates';

const message = (error: unknown) =>
  error instanceof ApiError ? error.message : 'No fue posible completar la operación.';
const label = (role: Rol) =>
  `${role.nombre}${role.permisosConfigurados === 0 ? ' — sin permisos configurados' : ''}`;
const roleIcon = (role: Rol) => {
  const code = role.codigo.toLowerCase();
  if (code.includes('admin')) return <AdminPanelSettings />;
  if (code.includes('inform')) return <Computer />;
  if (code.includes('practic')) return <School />;
  return <PersonOutlined />;
};
type NewUserForm = {
  nombres: string; apellidoPaterno: string; apellidoMaterno: string; dni: string;
  fechaNacimiento: string; correoElectronico: string; numeroTelefonico: string;
  regimenLaboral: '' | 'NOMBRADO' | 'CAS' | 'LOCADOR'; nombreUsuario: string;
};
const emptyNewUser = (): NewUserForm => ({ nombres: '', apellidoPaterno: '', apellidoMaterno: '', dni: '', fechaNacimiento: '', correoElectronico: '', numeroTelefonico: '', regimenLaboral: '', nombreUsuario: '' });

function SummaryCard({ icon, label, value, color, background }: { icon: React.ReactNode; label: string; value: string | number; color: string; background: string }): React.JSX.Element {
  return <Paper component="section" elevation={0} aria-label={label} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 104, p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 3, bgcolor: 'background.paper', boxShadow: '0 6px 20px rgba(13, 54, 82, 0.045)' }}>
    <Box aria-hidden="true" sx={{ display: 'grid', placeItems: 'center', flex: '0 0 auto', width: 48, height: 48, borderRadius: 2, bgcolor: background, color }}>{icon}</Box>
    <Box sx={{ minWidth: 0 }}><Typography color="text.secondary" variant="body2" sx={{ fontWeight: 700 }}>{label}</Typography><Typography sx={{ mt: 0.25, color, fontSize: 28, fontWeight: 800, lineHeight: 1.1 }}>{value}</Typography></Box>
  </Paper>;
}

export default function UsuariosPage(): React.JSX.Element {
  const [search, setSearch] = useState(''),
    [page, setPage] = useState(1),
    [roleFilter, setRoleFilter] = useState('TODOS'),
    [statusFilter, setStatusFilter] = useState('TODOS'),
    [createOpen, setCreateOpen] = useState(false),
    [selected, setSelected] = useState<Cuenta | null>(null),
    [newUser, setNewUser] = useState<NewUserForm>(emptyNewUser()),
    [roleIds, setRoleIds] = useState<number[]>([]),
    [motivo, setMotivo] = useState(''),
    [temporary, setTemporary] = useState<{ password: string; expires: string } | null>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const session = useCurrentSession();
  const allowed = session.data?.permisos.includes('seguridad.usuarios.administrar') ?? false;
  const cuentas = useQuery({
    queryKey: ['cuentas', page, search],
    queryFn: () => usuariosApi.cuentas(page, 25, search),
    enabled: allowed,
  });
  const roles = useQuery({ queryKey: ['roles'], queryFn: usuariosApi.roles, enabled: allowed });
  const detail = useQuery({
    queryKey: ['cuenta', selected?.cuentaId],
    queryFn: () => usuariosApi.detalle(selected!.cuentaId),
    enabled: Boolean(selected),
  });
  const history = useQuery({
    queryKey: ['cuenta-historial', selected?.cuentaId],
    queryFn: () => usuariosApi.historial(selected!.cuentaId),
    enabled: Boolean(selected),
  });
  const organization = useQuery({
    queryKey: ['cuenta-organizacion', selected?.personaId],
    queryFn: () => organizacionApi.historialOrganizacion(selected!.personaId),
    enabled: Boolean(selected),
  });
  const functions = useQuery({
    queryKey: ['cuenta-funciones', selected?.personaId],
    queryFn: () => organizacionApi.historialFunciones(selected!.personaId),
    enabled: Boolean(selected),
  });
  const units = useQuery({
    queryKey: ['cuenta-unidades'],
    queryFn: () => organizacionApi.unidades(1, 100),
    enabled: Boolean(selected),
  });
  const institutionFunctions = useQuery({
    queryKey: ['cuenta-funciones-catalogo'],
    queryFn: () => organizacionApi.funciones(1, 100),
    enabled: Boolean(selected),
  });
  const [organizationDialog, setOrganizationDialog] = useState<'unit' | 'function' | null>(null);
  const [organizationTarget, setOrganizationTarget] = useState('');
  const [organizationDate, setOrganizationDate] = useState(nowInLimaLocal());
  const [organizationCargo, setOrganizationCargo] = useState('');
  const organizationMutation = useMutation({
    mutationFn: async () => {
      if (!selected || !organizationTarget || !organizationDate) throw new Error('Completa los datos requeridos.');
      if (organizationDialog === 'function') {
        return organizacionApi.asignarFuncion({ personaId: selected.personaId, funcionId: Number(organizationTarget), modalidad: 'TITULAR', vigenteDesde: toIsoWithZone(organizationDate) });
      }
      const current = organization.data?.find((item) => item.vigenteHasta === null);
      if (current) return organizacionApi.reasignarPersona(selected.personaId, { unidadId: Number(organizationTarget), instante: toIsoWithZone(organizationDate), ...(organizationCargo ? { cargoReferencia: organizationCargo } : {}) });
      return organizacionApi.asignarPersona({ personaId: selected.personaId, unidadId: Number(organizationTarget), vigenteDesde: toIsoWithZone(organizationDate), ...(organizationCargo ? { cargoReferencia: organizationCargo } : {}) });
    },
    onSuccess: async () => {
      setOrganizationDialog(null); setOrganizationTarget(''); setOrganizationCargo('');
      await queryClient.invalidateQueries({ queryKey: ['cuenta-organizacion', selected?.personaId] });
      await queryClient.invalidateQueries({ queryKey: ['cuenta-funciones', selected?.personaId] });
    },
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['cuentas'] });
    if (selected) {
      void queryClient.invalidateQueries({ queryKey: ['cuenta', selected.cuentaId] });
      void queryClient.invalidateQueries({ queryKey: ['cuenta-historial', selected.cuentaId] });
    }
  };
  const toggle = (id: number) =>
    setRoleIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  const createWithPerson = useMutation({
    mutationFn: () => usuariosApi.crearConPersona({ ...newUser, regimenLaboral: newUser.regimenLaboral as 'NOMBRADO' | 'CAS' | 'LOCADOR', rolIds: roleIds }),
    onSuccess: (result) => { setCreateOpen(false); setNewUser(emptyNewUser()); setTemporary({ password: result.passwordTemporal, expires: result.fechaExpiracionTemporal }); refresh(); },
  });
  const updateRoles = useMutation({
    mutationFn: () =>
      usuariosApi.actualizarRoles(selected!.cuentaId, {
        version: detail.data!.version,
        rolIds: roleIds,
        ...(motivo ? { motivo } : {}),
      }),
    onSuccess: refresh,
  });
  const changeState = useMutation({
    mutationFn: () =>
      detail.data!.estado === 'ACTIVA'
        ? usuariosApi.desactivar(selected!.cuentaId, detail.data!.version, motivo || undefined)
        : usuariosApi.activar(selected!.cuentaId, detail.data!.version),
    onSuccess: refresh,
  });
  const resetPassword = useMutation({
    mutationFn: () => usuariosApi.resetear(selected!.cuentaId),
    onSuccess: (result) =>
      setTemporary({ password: result.passwordTemporal, expires: result.fechaExpiracionTemporal }),
  });
  const noPermissionSelected =
    roles.data?.filter((role) => roleIds.includes(role.rolId) && role.permisosConfigurados === 0) ??
    [];
  const visibleAccounts = (cuentas.data?.items ?? []).filter((account) =>
    (roleFilter === 'TODOS' || (account.roles ?? '').includes(roleFilter)) &&
    (statusFilter === 'TODOS' || account.estado === statusFilter),
  );
  const activeCount = (cuentas.data?.items ?? []).filter((account) => account.estado === 'ACTIVA').length;
  if (!allowed)
    return <Alert severity="warning">No tienes permiso para administrar usuarios.</Alert>;
  return (
    <Stack spacing={3}>
      <Box>
        <Typography color="text.secondary" variant="caption" sx={{ fontWeight: 700 }}>Administración&nbsp;&nbsp;/&nbsp;&nbsp;Gestión de usuarios</Typography>
        <Typography variant="h4" sx={{ lineHeight: 1.15 }}>Gestión de usuarios</Typography>
        <Typography color="text.secondary">
          Cuentas, roles vigentes y credenciales temporales.
        </Typography>
      </Box>
      {roles.data?.some((role) => role.estado === 'ACTIVO' && role.permisosConfigurados === 0) && (
        <Alert severity="info">
          Los roles marcados como “sin permisos configurados” pueden asignarse, pero no conceden
          acceso hasta una aprobación institucional y una migración posterior.
        </Alert>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0,1fr))', lg: 'repeat(4, minmax(0,1fr))' }, gap: 1.5 }}>
        <SummaryCard icon={<Groups />} label="Usuarios registrados" value={cuentas.data?.pagination.totalItems ?? 0} color="#075985" background="rgba(7,89,133,.10)" />
        <SummaryCard icon={<CheckCircleOutlined />} label="Cuentas activas" value={activeCount} color="#2E7D32" background="rgba(46,125,50,.11)" />
        <SummaryCard icon={<Block />} label="Cuentas inactivas" value={(cuentas.data?.items ?? []).length - activeCount} color="#B42318" background="rgba(180,35,24,.10)" />
        <SummaryCard icon={<Security />} label="Roles disponibles" value={roles.data?.length ?? 0} color="#5E35B1" background="rgba(94,53,177,.10)" />
      </Box>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        <TextField
          fullWidth
          slotProps={{ input: { startAdornment: <Search sx={{ mr: 1, color: 'text.secondary' }} /> } }}
          label="Buscar usuario o persona"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <TextField select label="Rol" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} sx={{ minWidth: 180 }}>
          <MenuItem value="TODOS">Todos</MenuItem>
          {(roles.data ?? []).map((role) => <MenuItem key={role.rolId} value={role.nombre}>{role.nombre}</MenuItem>)}
        </TextField>
        <TextField select label="Estado" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} sx={{ minWidth: 160 }}>
          <MenuItem value="TODOS">Todos</MenuItem><MenuItem value="ACTIVA">Activas</MenuItem><MenuItem value="DESACTIVADA">Inactivas</MenuItem>
        </TextField>
        <Button
          variant="contained"
          sx={{ minWidth: 180, whiteSpace: 'nowrap', alignSelf: { xs: 'stretch', md: 'center' } }}
          onClick={() => {
            setRoleIds([]);
            setNewUser(emptyNewUser());
            setCreateOpen(true);
          }}
          startIcon={<PersonAddAlt1 />}
        >
          Crear nuevo usuario
        </Button>
      </Stack>
      {cuentas.isError && <Alert severity="error">{message(cuentas.error)}</Alert>}
      {cuentas.isPending ? (
        <CircularProgress />
      ) : (
        <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
          <Box sx={{ display: { xs: 'none', md: 'grid' }, gridTemplateColumns: '60px minmax(220px, 1.5fr) minmax(130px, 1fr) minmax(140px, .7fr) minmax(190px, 1fr)', gap: 2, px: 2, py: 1.5, bgcolor: '#f5f8fb', fontWeight: 700 }}>
            <span>N.º</span><span>Personal</span><span>Usuario</span><span>Rol</span><span>Estado / Acción</span>
          </Box>
          {visibleAccounts.map((account, index) => (
            <Box
              key={account.cuentaId}
              sx={{
                display: 'grid', gridTemplateColumns: { xs: '1fr', md: '60px minmax(220px, 1.5fr) minmax(130px, 1fr) minmax(140px, .7fr) minmax(190px, 1fr)' }, gap: { xs: 1, md: 2 }, px: { xs: 1.5, md: 2 }, py: { xs: 1.5, md: 1.5 }, alignItems: 'center', borderTop: '1px solid', borderColor: 'divider',
              }}
            >
              <Typography color="text.secondary" sx={{ display: { xs: 'none', md: 'block' } }}>{index + 1}</Typography>
              <Box>
                <Typography sx={{ fontWeight: 700 }}>
                  {account.nombres} {account.apellidos}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'block', md: 'none' } }}>Usuario</Typography>
                <Typography variant="body2">{account.nombreUsuario}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'block', md: 'none' } }}>Rol</Typography>
                <Chip size="small" sx={{ justifySelf: 'start', maxWidth: '100%' }} label={account.roles ?? 'Sin roles'} />
              </Box>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', justifyContent: { xs: 'space-between', md: 'flex-start' } }}>
                <Chip size="small" color={account.estado === 'ACTIVA' ? 'success' : 'default'} label={account.estado} />
                <Button sx={{ whiteSpace: 'nowrap', minWidth: 92 }} startIcon={<Visibility />}
                size="small"
                onClick={() => {
                  setSelected(account);
                  setRoleIds([]);
                  setMotivo('');
                }}
              >
                Ver detalle
              </Button>
              </Stack>
            </Box>
          ))}
          {visibleAccounts.length === 0 && <Typography sx={{ p: 3 }} color="text.secondary">No hay usuarios que coincidan con los filtros.</Typography>}
        </Box>
      )}
      <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
        <Button disabled={page === 1} onClick={() => setPage((value) => value - 1)}>
          Anterior
        </Button>
        <Button
          disabled={!cuentas.data || page >= cuentas.data.pagination.totalPages}
          onClick={() => setPage((value) => value + 1)}
        >
          Siguiente
        </Button>
      </Stack>
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Crear nuevo usuario</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField fullWidth required label="Nombres" value={newUser.nombres} onChange={(e) => setNewUser({ ...newUser, nombres: e.target.value })} />
              <TextField fullWidth required label="Apellido paterno" value={newUser.apellidoPaterno} onChange={(e) => setNewUser({ ...newUser, apellidoPaterno: e.target.value })} />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField fullWidth required label="Apellido materno" value={newUser.apellidoMaterno} onChange={(e) => setNewUser({ ...newUser, apellidoMaterno: e.target.value })} />
              <TextField fullWidth required label="DNI" value={newUser.dni} onChange={(e) => setNewUser({ ...newUser, dni: e.target.value })} />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField fullWidth required type="date" label="Fecha de nacimiento" value={newUser.fechaNacimiento} onChange={(e) => setNewUser({ ...newUser, fechaNacimiento: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
              <TextField fullWidth required label="Correo electrónico" value={newUser.correoElectronico} onChange={(e) => setNewUser({ ...newUser, correoElectronico: e.target.value })} />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField fullWidth required label="Número telefónico" value={newUser.numeroTelefonico} onChange={(e) => setNewUser({ ...newUser, numeroTelefonico: e.target.value })} />
              <TextField fullWidth required select label="Régimen laboral" value={newUser.regimenLaboral} onChange={(e) => setNewUser({ ...newUser, regimenLaboral: e.target.value as NewUserForm['regimenLaboral'] })}>
                {['NOMBRADO', 'CAS', 'LOCADOR'].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
              </TextField>
            </Stack>
            <TextField required label="Nombre de usuario" value={newUser.nombreUsuario} onChange={(e) => setNewUser({ ...newUser, nombreUsuario: e.target.value })} />
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5, bgcolor: 'rgba(7,89,133,.025)' }}>
              <Typography variant="subtitle2" sx={{ mb: 1.25, fontWeight: 800 }}>Roles y permisos</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 1 }}>
                {roles.data
                  ?.filter((role) => role.estado === 'ACTIVO')
                  .map((role) => {
                    const checked = roleIds.includes(role.rolId);
                    return (
                      <Paper
                        key={role.rolId}
                        component="label"
                        variant="outlined"
                        sx={{ p: 1.25, display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer', borderColor: checked ? 'primary.main' : 'divider', bgcolor: checked ? 'rgba(7,89,133,.08)' : 'background.paper', transition: 'border-color .18s, background-color .18s' }}
                      >
                        <Checkbox checked={checked} onChange={() => toggle(role.rolId)} />
                        <Box sx={{ color: checked ? 'primary.main' : 'text.secondary', display: 'grid', placeItems: 'center' }}>{roleIcon(role)}</Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{role.nombre}</Typography>
                          <Typography variant="caption" color="text.secondary">{role.permisosConfigurados} permisos configurados</Typography>
                        </Box>
                      </Paper>
                    );
                  })}
              </Box>
            </Paper>
            {noPermissionSelected.length > 0 && (
              <Alert severity="warning">
                Se asignará {noPermissionSelected.map((role) => role.nombre).join(', ')} sin
                permisos efectivos. Confirme que la asignación administrativa es la esperada.
              </Alert>
            )}
          </Stack>
          {createWithPerson.isError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {message(createWithPerson.error)}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancelar</Button>
          <Button
            variant="contained"
            disabled={!newUser.nombres.trim() || !newUser.apellidoPaterno.trim() || !newUser.apellidoMaterno.trim() || !newUser.dni.trim() || !newUser.fechaNacimiento || !newUser.correoElectronico.trim() || !newUser.numeroTelefonico.trim() || !newUser.regimenLaboral || !newUser.nombreUsuario.trim() || !roleIds.length || createWithPerson.isPending}
            onClick={() => createWithPerson.mutate()}
          >
            Crear usuario y generar contraseña temporal
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} fullWidth maxWidth="md">
        <DialogTitle sx={{ pb: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: 2, bgcolor: 'rgba(7,89,133,.10)', color: 'primary.main' }}>
              <AccountCircle />
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>Detalle de cuenta</Typography>
              {detail.data && <Typography variant="body2" color="text.secondary" noWrap>{detail.data.nombres} {detail.data.apellidos} · @{detail.data.nombreUsuario}</Typography>}
            </Box>
            {detail.data && <Chip size="small" color={detail.data.estado === 'ACTIVA' ? 'success' : 'default'} label={detail.data.estado} />}
          </Box>
        </DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          {detail.isPending ? (
            <CircularProgress />
          ) : (
            detail.data && (
              <Stack spacing={2} sx={{ pt: 1 }}>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5, bgcolor: 'rgba(7,89,133,.025)' }}>
                  <Typography variant="subtitle2" sx={{ mb: 1.25, fontWeight: 800 }}>Roles y permisos</Typography>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 1 }}>
                    {roles.data?.filter((role) => role.estado === 'ACTIVO').map((role) => {
                      const checked = roleIds.length ? roleIds.includes(role.rolId) : detail.data.rolesDetalle.some((item) => item.rolId === role.rolId && !item.vigenteHasta);
                      return <Paper key={role.rolId} component="label" variant="outlined" sx={{ p: 1.25, display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer', borderColor: checked ? 'primary.main' : 'divider', bgcolor: checked ? 'rgba(7,89,133,.06)' : 'background.paper', transition: 'border-color .18s, background-color .18s' }}>
                        <Checkbox checked={checked} onChange={() => { if (!roleIds.length) setRoleIds(detail.data.rolesDetalle.filter((item) => !item.vigenteHasta).map((item) => item.rolId)); toggle(role.rolId); }} />
                        <Box sx={{ color: checked ? 'primary.main' : 'text.secondary', display: 'grid', placeItems: 'center' }}>{roleIcon(role)}</Box>
                        <Box sx={{ minWidth: 0 }}><Typography variant="body2" sx={{ fontWeight: 700 }}>{role.nombre}</Typography><Typography variant="caption" color="text.secondary">{role.permisosConfigurados} permisos configurados</Typography></Box>
                      </Paper>;
                    })}
                  </Box>
                </Paper>
                {noPermissionSelected.length > 0 && (
                  <Alert severity="warning">
                    Los roles seleccionados sin permisos no habilitarán operaciones.
                  </Alert>
                )}
                <TextField label="Motivo del cambio" helperText="Opcional. Se registra en el historial de auditoría." value={motivo} onChange={(event) => setMotivo(event.target.value)} multiline minRows={2} />
                {(updateRoles.isError || changeState.isError || resetPassword.isError) && (
                  <Alert severity="error">
                    {message(updateRoles.error ?? changeState.error ?? resetPassword.error)}
                  </Alert>
                )}
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                  <Button variant="contained" startIcon={<SaveOutlined />} onClick={() => updateRoles.mutate()} disabled={!roleIds.length || updateRoles.isPending}>Guardar roles</Button>
                  <Button color={detail.data.estado === 'ACTIVA' ? 'warning' : 'success'} startIcon={<PowerSettingsNew />} onClick={() => changeState.mutate()} disabled={changeState.isPending}>{detail.data.estado === 'ACTIVA' ? 'Desactivar cuenta' : 'Activar cuenta'}</Button>
                  <Button variant="outlined" startIcon={<LockReset />} onClick={() => resetPassword.mutate()} disabled={detail.data.estado !== 'ACTIVA' || resetPassword.isPending}>Restablecer contraseña</Button>
                </Stack>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5, bgcolor: 'rgba(7,89,133,.025)' }}>
                  <Stack direction="row" spacing={1} sx={{ mb: 1.5 }}>
                    <Business color="primary" fontSize="small" />
                    <Box><Typography variant="subtitle2" sx={{ fontWeight: 800 }}>Organización y horario</Typography><Typography variant="caption" color="text.secondary">Gestiona todo desde esta cuenta</Typography></Box>
                  </Stack>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1 }}>
                    <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                      <BadgeOutlined color="primary" fontSize="small" />
                      <Typography variant="caption" color="text.secondary">Unidad y cargo</Typography>
                      {organization.data?.filter((item) => item.vigenteHasta === null).map((item) => <Box key={item.asignacionId}><Typography variant="body2" sx={{ fontWeight: 700 }}>Unidad #{item.unidadId}</Typography><Typography variant="caption" color="text.secondary">{item.cargoReferencia ?? 'Sin cargo'}</Typography></Box>)}
                      {!organization.data?.some((item) => item.vigenteHasta === null) && <Typography variant="body2" color="text.secondary">Sin asignar</Typography>}
                      <Button size="small" sx={{ mt: .75, px: 0 }} onClick={() => { setOrganizationDialog('unit'); setOrganizationDate(nowInLimaLocal()); }}>Asignar / reasignar</Button>
                    </Paper>
                    <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                      <Business color="primary" fontSize="small" />
                      <Typography variant="caption" color="text.secondary">Función institucional</Typography>
                      {functions.data?.filter((item) => item.vigenteHasta === null).map((item) => <Box key={item.asignacionId}><Typography variant="body2" sx={{ fontWeight: 700 }}>Función #{item.funcionId}</Typography><Typography variant="caption" color="text.secondary">{item.modalidad}</Typography></Box>)}
                      {!functions.data?.some((item) => item.vigenteHasta === null) && <Typography variant="body2" color="text.secondary">Sin asignar</Typography>}
                      <Button size="small" sx={{ mt: .75, px: 0 }} onClick={() => { setOrganizationDialog('function'); setOrganizationDate(nowInLimaLocal()); }}>Asignar función</Button>
                    </Paper>
                    <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                      <CalendarMonth color="primary" fontSize="small" />
                      <Typography variant="caption" color="text.secondary">Horario mensual</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>Administrar turnos</Typography>
                      <Typography variant="caption" color="text.secondary">Consulta y registra horarios</Typography>
                      <Button size="small" sx={{ mt: .75, px: 0 }} onClick={() => navigate(`/horario?personaId=${selected!.personaId}`)}>Abrir horario</Button>
                    </Paper>
                  </Box>
                </Paper>
                <Paper variant="outlined" sx={{ borderRadius: 2.5, overflow: 'hidden' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, bgcolor: 'rgba(7,89,133,.04)' }}><History fontSize="small" color="primary" /><Typography variant="subtitle2" sx={{ fontWeight: 800 }}>Historial de actividad</Typography></Box>
                  <Box sx={{ maxHeight: 230, overflowY: 'auto' }}>
                    {history.data?.map((event, index) => <Box key={index} sx={{ display: 'flex', gap: 1.25, p: 1.25, borderTop: '1px solid', borderColor: 'divider' }}><Box sx={{ mt: .75, width: 8, height: 8, flex: '0 0 auto', borderRadius: '50%', bgcolor: 'primary.main' }} /><Box><Typography variant="body2" sx={{ fontWeight: 700 }}>{event.accion}</Typography><Typography variant="caption" color="text.secondary">{new Date(event.fechaEvento).toLocaleString()} · {event.actorNombreUsuario ?? 'Sistema'}</Typography></Box></Box>)}
                    {!history.data?.length && <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>Sin actividad registrada.</Typography>}
                  </Box>
                </Paper>
              </Stack>
            )
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelected(null)}>Cerrar</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(organizationDialog)} onClose={() => !organizationMutation.isPending && setOrganizationDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>{organizationDialog === 'function' ? 'Asignar función institucional' : 'Asignar unidad organizacional'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField select label={organizationDialog === 'function' ? 'Función institucional' : 'Unidad organizacional'} value={organizationTarget} onChange={(event) => setOrganizationTarget(event.target.value)} fullWidth>
              <MenuItem value="">Selecciona una opción</MenuItem>
              {organizationDialog === 'function'
                ? (institutionFunctions.data?.items ?? []).map((item) => <MenuItem key={item.funcionId} value={item.funcionId}>{item.nombre}</MenuItem>)
                : (units.data?.items ?? []).map((item) => <MenuItem key={item.unidadId} value={item.unidadId}>{item.nombreOficial}</MenuItem>)}
            </TextField>
            {organizationDialog === 'unit' && <TextField label="Cargo o cargo de referencia" value={organizationCargo} onChange={(event) => setOrganizationCargo(event.target.value)} fullWidth />}
            <TextField label="Fecha de inicio" type="datetime-local" value={organizationDate} onChange={(event) => setOrganizationDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} fullWidth />
            {organizationMutation.isError && <Alert severity="error">{message(organizationMutation.error)}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOrganizationDialog(null)}>Cancelar</Button>
          <Button variant="contained" disabled={!organizationTarget || organizationMutation.isPending} onClick={() => organizationMutation.mutate()}>Guardar asignación</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(temporary)} onClose={() => setTemporary(null)}>
        <DialogTitle>Contraseña temporal</DialogTitle>
        <DialogContent>
          <Alert severity="warning">
            Muéstrala una sola vez. Vence el{' '}
            {temporary && new Date(temporary.expires).toLocaleString()} y deberá cambiarse al
            iniciar sesión.
          </Alert>
          <Typography sx={{ mt: 2, fontFamily: 'monospace', fontWeight: 700 }}>
            {temporary?.password}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTemporary(null)}>Cerrar</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
