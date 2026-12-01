import { httpGet, httpPatch, httpPost } from '../../../shared/api/http-client';
import type { components } from '../../../shared/api/generated/schema';
import type {
  AliasUnidad,
  AsignacionFuncion,
  AsignacionOrganizacional,
  CrearFuncion,
  CrearUbicacion,
  CrearUnidad,
  Funcion,
  FuncionesPage,
  PersonasPage,
  Persona,
  Ubicacion,
  UbicacionesPage,
  Unidad,
  UnidadesPage,
} from '../types/organizacion';

const query = (values: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams();
  Object.entries(values).forEach(
    ([key, value]) => value !== undefined && params.set(key, String(value)),
  );
  return params.size ? `?${params.toString()}` : '';
};

export const organizacionApi = {
  unidades: (page: number, pageSize: number, search?: string, signal?: AbortSignal) =>
    httpGet<UnidadesPage>(
      `/api/v1/unidades-organizacionales${query({ page, pageSize, search })}`,
      signal,
    ),
  arbolUnidades: (signal?: AbortSignal) =>
    httpGet<Unidad[]>('/api/v1/unidades-organizacionales/arbol', signal),
  unidad: (id: number, signal?: AbortSignal) =>
    httpGet<Unidad>(`/api/v1/unidades-organizacionales/${id}`, signal),
  crearUnidad: (body: CrearUnidad) => httpPost<Unidad>('/api/v1/unidades-organizacionales', body),
  editarUnidad: (
    id: number,
    body: {
      version: string;
      nombreOficial?: string;
      tipoUnidad?: string | null;
      criticidadConfigurada?: 'NORMAL' | 'ALTA' | 'CRITICA' | null;
      observaciones?: string | null;
    },
  ) => httpPatch<Unidad>(`/api/v1/unidades-organizacionales/${id}`, body),
  cambiarPadreUnidad: (id: number, version: string, padreId: number | null) =>
    httpPost<Unidad>(`/api/v1/unidades-organizacionales/${id}/cambio-padre`, { version, padreId }),
  estadoUnidad: (id: number, version: string, activar: boolean) =>
    httpPost<Unidad>(
      `/api/v1/unidades-organizacionales/${id}/${activar ? 'activacion' : 'inactivacion'}`,
      { version },
    ),
  aliases: (id: number, signal?: AbortSignal) =>
    httpGet<AliasUnidad[]>(`/api/v1/unidades-organizacionales/${id}/aliases`, signal),
  crearAlias: (id: number, alias: string) =>
    httpPost<AliasUnidad>(`/api/v1/unidades-organizacionales/${id}/aliases`, { alias }),

  ubicaciones: (page: number, pageSize: number, search?: string, signal?: AbortSignal) =>
    httpGet<UbicacionesPage>(
      `/api/v1/ubicaciones-fisicas${query({ page, pageSize, search })}`,
      signal,
    ),
  arbolUbicaciones: (signal?: AbortSignal) =>
    httpGet<Ubicacion[]>('/api/v1/ubicaciones-fisicas/arbol', signal),
  ubicacion: (id: number, signal?: AbortSignal) =>
    httpGet<Ubicacion>(`/api/v1/ubicaciones-fisicas/${id}`, signal),
  crearUbicacion: (body: CrearUbicacion) =>
    httpPost<Ubicacion>('/api/v1/ubicaciones-fisicas', body),
  editarUbicacion: (
    id: number,
    body: {
      version: string;
      nombre?: string;
      tipoUbicacion?: Ubicacion['tipoUbicacion'];
      observaciones?: string | null;
    },
  ) => httpPatch<Ubicacion>(`/api/v1/ubicaciones-fisicas/${id}`, body),
  cambiarPadreUbicacion: (id: number, version: string, padreId: number | null) =>
    httpPost<Ubicacion>(`/api/v1/ubicaciones-fisicas/${id}/cambio-padre`, { version, padreId }),
  estadoUbicacion: (id: number, version: string, activar: boolean) =>
    httpPost<Ubicacion>(
      `/api/v1/ubicaciones-fisicas/${id}/${activar ? 'activacion' : 'inactivacion'}`,
      { version },
    ),

  personas: (page: number, pageSize: number, search?: string, signal?: AbortSignal) =>
    httpGet<PersonasPage>(`/api/v1/personas${query({ page, pageSize, search })}`, signal),
  persona: (id: number, signal?: AbortSignal) => httpGet<Persona>(`/api/v1/personas/${id}`, signal),
  crearPersona: (body: {
    nombres: string;
    apellidos: string;
    apellidoPaterno?: string | null;
    apellidoMaterno?: string | null;
    dni?: string | null;
    fechaNacimiento?: string | null;
    correoElectronico?: string | null;
    numeroTelefonico?: string | null;
    regimenLaboral?: 'NOMBRADO' | 'CAS' | 'LOCADOR' | null;
    observaciones?: string | null;
    estado?: 'ACTIVO' | 'INACTIVO';
  }) => httpPost<Persona>('/api/v1/personas', body),
  editarPersona: (
    id: number,
    body: {
      version: string;
      nombres?: string;
      apellidos?: string;
      apellidoPaterno?: string | null;
      apellidoMaterno?: string | null;
      dni?: string | null;
      fechaNacimiento?: string | null;
      correoElectronico?: string | null;
      numeroTelefonico?: string | null;
      regimenLaboral?: 'NOMBRADO' | 'CAS' | 'LOCADOR' | null;
      observaciones?: string | null;
      estado?: 'ACTIVO' | 'INACTIVO';
    },
  ) => httpPatch<Persona>(`/api/v1/personas/${id}`, body),
  personasUnidad: (unidadId: number, en: string, page = 1, pageSize = 25, signal?: AbortSignal) =>
    httpGet<PersonasPage>(
      `/api/v1/unidades-organizacionales/${unidadId}/personas${query({ en, page, pageSize })}`,
      signal,
    ),
  historialOrganizacion: (id: number, signal?: AbortSignal) =>
    httpGet<AsignacionOrganizacional[]>(
      `/api/v1/personas/${id}/asignaciones-organizacionales`,
      signal,
    ),
  historialFunciones: (id: number, signal?: AbortSignal) =>
    httpGet<AsignacionFuncion[]>(
      `/api/v1/personas/${id}/asignaciones-funciones-institucionales`,
      signal,
    ),
  asignarPersona: (body: components['schemas']['AsignarPersonaUnidadDto']) =>
    httpPost<AsignacionOrganizacional>('/api/v1/asignaciones-organizacionales', body),
  reasignarPersona: (id: number, body: components['schemas']['ReasignarPersonaDto']) =>
    httpPost<AsignacionOrganizacional>(`/api/v1/personas/${id}/reasignacion-organizacional`, body),
  finalizarAsignacion: (id: number, vigenteHasta: string) =>
    httpPost<AsignacionOrganizacional>(`/api/v1/asignaciones-organizacionales/${id}/finalizacion`, {
      vigenteHasta,
    }),
  asignarFuncion: (body: components['schemas']['AsignarFuncionDto']) =>
    httpPost<AsignacionFuncion>('/api/v1/asignaciones-funciones-institucionales', body),
  finalizarFuncion: (id: number, vigenteHasta: string) =>
    httpPost<AsignacionFuncion>(
      `/api/v1/asignaciones-funciones-institucionales/${id}/finalizacion`,
      { vigenteHasta },
    ),

  funciones: (page: number, pageSize: number, search?: string, signal?: AbortSignal) =>
    httpGet<FuncionesPage>(
      `/api/v1/funciones-institucionales${query({ page, pageSize, search })}`,
      signal,
    ),
  funcion: (id: number, signal?: AbortSignal) =>
    httpGet<Funcion>(`/api/v1/funciones-institucionales/${id}`, signal),
  crearFuncion: (body: CrearFuncion) =>
    httpPost<Funcion>('/api/v1/funciones-institucionales', body),
  editarFuncion: (
    id: number,
    body: { version: string; nombre?: string; descripcion?: string | null },
  ) => httpPatch<Funcion>(`/api/v1/funciones-institucionales/${id}`, body),
  estadoFuncion: (id: number, version: string, activar: boolean) =>
    httpPost<Funcion>(
      `/api/v1/funciones-institucionales/${id}/${activar ? 'activacion' : 'inactivacion'}`,
      { version },
    ),
  personasFuncion: (id: number, en: string, page = 1, pageSize = 25, signal?: AbortSignal) =>
    httpGet<PersonasPage>(
      `/api/v1/funciones-institucionales/${id}/personas${query({ en, page, pageSize })}`,
      signal,
    ),
};
