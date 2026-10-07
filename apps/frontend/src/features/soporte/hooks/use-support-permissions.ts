import { useCurrentSession } from '../../auth/hooks/use-current-session';

export function useSupportPermissions() {
  const session = useCurrentSession();
  const permissions = new Set(session.data?.permisos ?? []);
  const solicitudesCrear = permissions.has('soporte.solicitudes.crear');
  const incidenciasCrear = permissions.has('soporte.incidencias.crear');

  return {
    solicitudesConsultar: permissions.has('soporte.solicitudes.consultar'),
    solicitudesCrear,
    solicitudesActualizar: permissions.has('soporte.solicitudes.actualizar'),
    incidenciasConsultar: permissions.has('soporte.incidencias.consultar'),
    incidenciasCrear,
    crearSolicitud: solicitudesCrear && incidenciasCrear,
  };
}
