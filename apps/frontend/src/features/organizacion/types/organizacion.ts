import type { components } from '../../../shared/api/generated/schema';

export type Unidad = components['schemas']['UnidadResponseDto'];
export type Ubicacion = components['schemas']['UbicacionResponseDto'];
export type Funcion = components['schemas']['FuncionResponseDto'];
export interface Persona {
  personaId: number;
  nombres: string;
  apellidos: string;
    apellidoPaterno?: string | null;
    apellidoMaterno?: string | null;
    dni?: string | null;
    fechaNacimiento?: string | null;
    correoElectronico?: string | null;
    numeroTelefonico?: string | null;
    regimenLaboral?: 'NOMBRADO' | 'CAS' | 'LOCADOR' | null;
  estado: 'ACTIVO' | 'INACTIVO';
  observaciones?: string | null;
  version?: string;
}
export type AliasUnidad = components['schemas']['AliasUnidadResponseDto'];
export type AsignacionOrganizacional = components['schemas']['AsignacionOrganizacionalResponseDto'];
export type AsignacionFuncion = components['schemas']['AsignacionFuncionResponseDto'];
export type UnidadesPage = components['schemas']['UnidadesPageResponseDto'];
export type UbicacionesPage = components['schemas']['UbicacionesPageResponseDto'];
export type PersonasPage = components['schemas']['PersonasPageResponseDto'];
export type FuncionesPage = components['schemas']['FuncionesPageResponseDto'];
export type CrearUnidad = components['schemas']['CrearUnidadDto'];
export type CrearUbicacion = components['schemas']['CrearUbicacionDto'];
export type CrearFuncion = components['schemas']['CrearFuncionDto'];

export type ModalidadFuncion = 'TITULAR' | 'ENCARGADO' | 'SUPLENTE';
export type CriticidadUnidad = 'NORMAL' | 'ALTA' | 'CRITICA';
export type TipoUbicacionFisica = 'SEDE' | 'EDIFICIO' | 'PABELLON' | 'PISO' | 'AMBIENTE';

export interface TreeItemNode {
  id: number;
  parentId: number | null;
  label: string;
  detail?: string;
}
