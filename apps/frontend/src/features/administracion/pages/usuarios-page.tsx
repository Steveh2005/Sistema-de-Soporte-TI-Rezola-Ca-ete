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
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError } from '../../../shared/api/http-client';
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import { usuariosApi, type Cuenta, type Rol } from '../api/usuarios-api';

const message = (error: unknown) =>
  error instanceof ApiError ? error.message : 'No fue posible completar la operación.';
const label = (role: Rol) =>
  `${role.nombre}${role.permisosConfigurados === 0 ? ' — sin permisos configurados' : ''}`;

export default function UsuariosPage(): React.JSX.Element {
  const [search, setSearch] = useState(''),
    [page, setPage] = useState(1),
    [createOpen, setCreateOpen] = useState(false),
    [selected, setSelected] = useState<Cuenta | null>(null),
    [personaId, setPersonaId] = useState(''),
    [nombreUsuario, setNombreUsuario] = useState(''),
    [roleIds, setRoleIds] = useState<number[]>([]),
    [motivo, setMotivo] = useState(''),
    [temporary, setTemporary] = useState<{ password: string; expires: string } | null>(null);
  const queryClient = useQueryClient();
  const session = useCurrentSession();
  const allowed = session.data?.permisos.includes('seguridad.usuarios.administrar') ?? false;
  const cuentas = useQuery({
    queryKey: ['cuentas', page, search],
    queryFn: () => usuariosApi.cuentas(page, 25, search),
    enabled: allowed,
  });
  const roles = useQuery({ queryKey: ['roles'], queryFn: usuariosApi.roles, enabled: allowed });
  const people = useQuery({
    queryKey: ['personas-disponibles', search],
    queryFn: () => usuariosApi.personasDisponibles(search),
    enabled: allowed,
  });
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
  const create = useMutation({
    mutationFn: usuariosApi.crear,
    onSuccess: (result) => {
      setCreateOpen(false);
      setTemporary({ password: result.passwordTemporal, expires: result.fechaExpiracionTemporal });
      refresh();
    },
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
  if (!allowed)
    return <Alert severity="warning">No tienes permiso para administrar usuarios.</Alert>;
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4">Gestión de usuarios</Typography>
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
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField
          label="Buscar usuario o persona"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <Button
          variant="contained"
          onClick={() => {
            setRoleIds([]);
            setCreateOpen(true);
          }}
        >
          Crear cuenta
        </Button>
      </Stack>
      {cuentas.isError && <Alert severity="error">{message(cuentas.error)}</Alert>}
      {cuentas.isPending ? (
        <CircularProgress />
      ) : (
        <Stack spacing={1}>
          {cuentas.data?.items.map((account) => (
            <Box
              key={account.cuentaId}
              sx={{
                p: 2,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 2,
                display: 'flex',
                gap: 2,
                alignItems: 'center',
              }}
            >
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ fontWeight: 700 }}>
                  {account.nombres} {account.apellidos} · {account.nombreUsuario}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {account.roles ?? 'Sin roles'} · {account.estado}
                </Typography>
              </Box>
              <Button
                onClick={() => {
                  setSelected(account);
                  setRoleIds([]);
                  setMotivo('');
                }}
              >
                Ver detalle
              </Button>
            </Box>
          ))}
        </Stack>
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
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth>
        <DialogTitle>Crear cuenta</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              select
              label="Persona activa sin cuenta"
              value={personaId}
              onChange={(event) => setPersonaId(event.target.value)}
            >
              {people.data?.items.map((person) => (
                <MenuItem key={person.personaId} value={person.personaId}>
                  {person.apellidos}, {person.nombres}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Nombre de usuario"
              value={nombreUsuario}
              onChange={(event) => setNombreUsuario(event.target.value)}
            />
            {roles.data
              ?.filter((role) => role.estado === 'ACTIVO')
              .map((role) => (
                <FormControlLabel
                  key={role.rolId}
                  control={
                    <Checkbox
                      checked={roleIds.includes(role.rolId)}
                      onChange={() => toggle(role.rolId)}
                    />
                  }
                  label={label(role)}
                />
              ))}
            {noPermissionSelected.length > 0 && (
              <Alert severity="warning">
                Se asignará {noPermissionSelected.map((role) => role.nombre).join(', ')} sin
                permisos efectivos. Confirme que la asignación administrativa es la esperada.
              </Alert>
            )}
          </Stack>
          {create.isError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {message(create.error)}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancelar</Button>
          <Button
            variant="contained"
            disabled={!personaId || !nombreUsuario.trim() || !roleIds.length || create.isPending}
            onClick={() =>
              create.mutate({ personaId: Number(personaId), nombreUsuario, rolIds: roleIds })
            }
          >
            Crear
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} fullWidth maxWidth="md">
        <DialogTitle>Detalle de cuenta</DialogTitle>
        <DialogContent>
          {detail.isPending ? (
            <CircularProgress />
          ) : (
            detail.data && (
              <Stack spacing={2} sx={{ pt: 1 }}>
                <Typography>
                  <b>
                    {detail.data.nombres} {detail.data.apellidos}
                  </b>{' '}
                  · {detail.data.nombreUsuario} · {detail.data.estado}
                </Typography>
                <Typography variant="subtitle2">Roles vigentes</Typography>
                {roles.data
                  ?.filter((role) => role.estado === 'ACTIVO')
                  .map((role) => (
                    <FormControlLabel
                      key={role.rolId}
                      control={
                        <Checkbox
                          checked={
                            roleIds.length
                              ? roleIds.includes(role.rolId)
                              : detail.data.rolesDetalle.some(
                                  (item) => item.rolId === role.rolId && !item.vigenteHasta,
                                )
                          }
                          onChange={() => {
                            if (!roleIds.length)
                              setRoleIds(
                                detail.data.rolesDetalle
                                  .filter((item) => !item.vigenteHasta)
                                  .map((item) => item.rolId),
                              );
                            toggle(role.rolId);
                          }}
                        />
                      }
                      label={label(role)}
                    />
                  ))}
                {noPermissionSelected.length > 0 && (
                  <Alert severity="warning">
                    Los roles seleccionados sin permisos no habilitarán operaciones.
                  </Alert>
                )}
                <TextField
                  label="Motivo"
                  value={motivo}
                  onChange={(event) => setMotivo(event.target.value)}
                  multiline
                  minRows={2}
                />
                {(updateRoles.isError || changeState.isError || resetPassword.isError) && (
                  <Alert severity="error">
                    {message(updateRoles.error ?? changeState.error ?? resetPassword.error)}
                  </Alert>
                )}
                <Stack direction="row" spacing={1}>
                  <Button
                    variant="contained"
                    onClick={() => updateRoles.mutate()}
                    disabled={!roleIds.length || updateRoles.isPending}
                  >
                    Guardar roles
                  </Button>
                  <Button
                    color={detail.data.estado === 'ACTIVA' ? 'warning' : 'success'}
                    onClick={() => changeState.mutate()}
                    disabled={changeState.isPending}
                  >
                    {detail.data.estado === 'ACTIVA' ? 'Desactivar' : 'Activar'}
                  </Button>
                  <Button
                    onClick={() => resetPassword.mutate()}
                    disabled={detail.data.estado !== 'ACTIVA' || resetPassword.isPending}
                  >
                    Restablecer
                  </Button>
                </Stack>
                <Typography variant="subtitle2">Historial</Typography>
                {history.data?.map((event, index) => (
                  <Typography key={index} variant="body2">
                    {new Date(event.fechaEvento).toLocaleString()} · {event.accion} ·{' '}
                    {event.actorNombreUsuario ?? 'Sistema'}
                  </Typography>
                ))}
              </Stack>
            )
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelected(null)}>Cerrar</Button>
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
