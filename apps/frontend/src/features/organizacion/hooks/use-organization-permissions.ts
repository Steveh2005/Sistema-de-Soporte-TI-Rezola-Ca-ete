import { useCurrentSession } from '../../auth/hooks/use-current-session';
export function useOrganizationPermissions() {
  const session = useCurrentSession();
  const permisos = new Set(session.data?.permisos ?? []);
  return {
    consultar: permisos.has('organizacion.consultar'),
    estructura: permisos.has('organizacion.estructura.administrar'),
    personas: permisos.has('organizacion.personas.asignar'),
    funciones: permisos.has('organizacion.funciones.asignar'),
  };
}
