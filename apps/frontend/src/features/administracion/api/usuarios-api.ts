import { httpGet, httpPost } from '../../../shared/api/http-client';
export interface Cuenta {
  cuentaId: number;
  nombreUsuario: string;
  estado: string;
  personaId: number;
  nombres: string;
  apellidos: string;
  roles: string | null;
  version: string;
}
export interface Page<T> {
  items: T[];
  pagination: { page: number; pageSize: number; totalItems: number; totalPages: number };
}
export interface Rol {
  rolId: number;
  codigo: string;
  nombre: string;
  estado: string;
  permisosConfigurados: number;
}
export interface CuentaDetalle extends Cuenta {
  rolesDetalle: Array<{ rolId: number; nombre: string; vigenteHasta: string | null }>;
}
export interface AuditoriaCuenta {
  fechaEvento: string;
  accion: string;
  actorNombreUsuario: string | null;
}
const query = (input: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  Object.entries(input).forEach(([k, v]) => v !== undefined && p.set(k, String(v)));
  return p.size ? `?${p}` : '';
};
export const usuariosApi = {
  cuentas: (page: number, pageSize: number, search: string) =>
    httpGet<Page<Cuenta>>(
      `/api/v1/cuentas${query({ page, pageSize, search: search || undefined })}`,
    ),
  personasDisponibles: (search: string) =>
    httpGet<Page<{ personaId: number; nombres: string; apellidos: string }>>(
      `/api/v1/cuentas/personas-disponibles${query({ page: 1, pageSize: 50, search: search || undefined })}`,
    ),
  roles: () => httpGet<Rol[]>('/api/v1/cuentas/roles'),
  detalle: (id: number) => httpGet<CuentaDetalle>(`/api/v1/cuentas/${id}`),
  historial: (id: number) => httpGet<AuditoriaCuenta[]>(`/api/v1/cuentas/${id}/historial`),
  crear: (body: { personaId: number; nombreUsuario: string; rolIds: number[] }) =>
    httpPost<{ cuentaId: number; passwordTemporal: string; fechaExpiracionTemporal: string }>(
      '/api/v1/cuentas',
      body,
    ),
  crearConPersona: (body: {
    nombres: string; apellidoPaterno: string; apellidoMaterno: string; dni: string;
    fechaNacimiento: string; correoElectronico: string; numeroTelefonico: string;
    regimenLaboral: 'NOMBRADO' | 'CAS' | 'LOCADOR'; nombreUsuario: string; rolIds: number[];
  }) => httpPost<{ cuentaId: number; personaId: number; passwordTemporal: string; fechaExpiracionTemporal: string }>(
    '/api/v1/cuentas/con-persona', body,
  ),
  actualizarRoles: (id: number, body: { version: string; rolIds: number[]; motivo?: string }) =>
    httpPost<{ cuentaId: number }>(`/api/v1/cuentas/${id}/roles`, body),
  desactivar: (id: number, version: string, motivo?: string) =>
    httpPost<void>(`/api/v1/cuentas/${id}/desactivacion`, { version, motivo }),
  activar: (id: number, version: string) =>
    httpPost<void>(`/api/v1/cuentas/${id}/activacion`, { version }),
  resetear: (id: number) =>
    httpPost<{ cuentaId: number; passwordTemporal: string; fechaExpiracionTemporal: string }>(
      `/api/v1/cuentas/${id}/reset-password`,
    ),
};
