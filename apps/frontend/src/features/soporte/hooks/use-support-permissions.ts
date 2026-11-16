import { useCurrentSession } from '../../auth/hooks/use-current-session';

export type SupportPermissions = {
  solicitudesConsultar: boolean;
  solicitudesCrear: boolean;
  solicitudesActualizar: boolean;
  incidenciasConsultar: boolean;
  incidenciasCrear: boolean;
  crearSolicitud: boolean;
  incidenciasActualizar?: boolean;
  incidenciasCambiarEstado?: boolean;
  incidenciasAjustarPrioridad?: boolean;
  politicasConsultar?: boolean;
  politicasAdministrar?: boolean;
};

export function useSupportPermissions(): SupportPermissions {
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
    incidenciasActualizar: permissions.has('soporte.incidencias.actualizar'),
    incidenciasCambiarEstado: permissions.has('soporte.incidencias.estado.cambiar'),
    incidenciasAjustarPrioridad: permissions.has('soporte.incidencias.prioridad.ajustar'),
    politicasConsultar: permissions.has('prioridad.politicas.consultar'),
    politicasAdministrar: permissions.has('prioridad.politicas.administrar'),
    crearSolicitud: solicitudesCrear && incidenciasCrear,
  };
}
