import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsDefined,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import type { Prioridad } from '../../prioridad/domain/prioridad.values';
import type { EstadoIncidencia } from '../domain/soporte.values';

const VERSION = /^[A-Za-z0-9_-]{11}$/;
const INSTANT = /(?:Z|[+-]\d{2}:\d{2})$/i;
const estados = [
  'REGISTRADA',
  'EN_ATENCION',
  'EN_ESPERA',
  'RESUELTA',
  'CERRADA',
  'ANULADA',
] as const;
const impactos = ['BAJO', 'MEDIO', 'ALTO'];
const severidades = ['BAJA', 'MEDIA', 'ALTA'];
const prioridades = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'] as const;

export class VersionDto {
  @ApiProperty({ description: 'ROWVERSION opaca en Base64URL' })
  @IsString()
  @Matches(VERSION)
  version!: string;
}

export class SolicitudesQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 25, enum: [10, 25, 50, 100] })
  @Type(() => Number)
  @IsInt()
  @IsIn([10, 25, 50, 100])
  pageSize = 25;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  unidadSolicitanteId?: number;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsString()
  @Matches(INSTANT)
  fechaRecepcionDesde?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsString()
  @Matches(INSTANT)
  fechaRecepcionHasta?: string;
}

export class IncidenciasQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 25, enum: [10, 25, 50, 100] })
  @Type(() => Number)
  @IsInt()
  @IsIn([10, 25, 50, 100])
  pageSize = 25;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  unidadSolicitanteId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  solicitudId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clasificacionIncidenciaId?: number;

  @ApiPropertyOptional({ enum: estados })
  @IsOptional()
  @IsIn(estados)
  estadoActual?: EstadoIncidencia;

  @ApiPropertyOptional({ enum: prioridades })
  @IsOptional()
  @IsIn(prioridades)
  prioridadActual?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bienTecnologicoId?: number;
}

export class CrearIncidenciaDto {
  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clasificacionIncidenciaId!: number;

  @ApiPropertyOptional({ type: Number, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bienTecnologicoId?: number | null;

  @ApiPropertyOptional({ type: String, maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  referenciaOriginalBien?: string | null;

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  problema!: string;

  @ApiProperty({ enum: impactos })
  @IsIn(impactos)
  impacto!: 'BAJO' | 'MEDIO' | 'ALTO';

  @ApiProperty({ enum: severidades })
  @IsIn(severidades)
  severidad!: 'BAJA' | 'MEDIA' | 'ALTA';

  @ApiPropertyOptional({ type: String, maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
}

export class CrearSolicitudDto {
  @ApiPropertyOptional({ type: String, maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  referenciasExternas?: string | null;

  @ApiProperty({ maxLength: 300 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  asunto!: string;

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  descripcion!: string;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  unidadSolicitanteId!: number;

  @ApiPropertyOptional({ type: Number, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  personaSolicitanteId?: number | null;

  @ApiPropertyOptional({ type: String, maxLength: 300, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  remitenteSnapshot?: string | null;

  @ApiPropertyOptional({ type: String, maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;

  @ApiProperty({ type: () => CrearIncidenciaDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => CrearIncidenciaDto)
  primeraIncidencia!: CrearIncidenciaDto;
}

export class ActualizarUnidadSolicitudDto extends VersionDto {
  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  unidadSolicitanteId!: number;
}

export class ActualizarImpactoSeveridadDto extends VersionDto {
  @ApiProperty({ enum: impactos }) @IsIn(impactos) impacto!: 'BAJO' | 'MEDIO' | 'ALTO';
  @ApiProperty({ enum: severidades }) @IsIn(severidades) severidad!: 'BAJA' | 'MEDIA' | 'ALTA';
}

export class IdentificarBienDto extends VersionDto {
  @ApiProperty({ type: Number, nullable: true })
  @ValidateIf((_object, value) => value !== null)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bienTecnologicoId!: number | null;
}

export class CambioEstadoDto {
  @ApiProperty({ enum: estados }) @IsIn(estados) nuevoEstado!: EstadoIncidencia;
  @ApiPropertyOptional({ type: String, maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  motivo?: string | null;
  @ApiPropertyOptional({ type: String, maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  secuenciaEstadoEsperada!: number;
}

export class AjustarPrioridadDto {
  @ApiProperty({ enum: prioridades }) @IsIn(prioridades) prioridad!: Prioridad;
  @ApiProperty({ maxLength: 1000 }) @IsString() @IsNotEmpty() @MaxLength(1000) motivo!: string;
  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  secuenciaPrioridadEsperada!: number;
}

export class CrearClasificacionDto {
  @ApiProperty({ maxLength: 50 }) @IsString() @IsNotEmpty() @MaxLength(50) codigo!: string;
  @ApiProperty({ maxLength: 200 }) @IsString() @IsNotEmpty() @MaxLength(200) nombre!: string;
  @ApiPropertyOptional({ type: String, maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  descripcion?: string | null;
}

export class ActualizarClasificacionDto extends CrearClasificacionDto {
  @ApiProperty({ enum: ['ACTIVO', 'INACTIVO'] }) @IsIn(['ACTIVO', 'INACTIVO']) estado!:
    'ACTIVO' | 'INACTIVO';
  @ApiProperty({ description: 'ROWVERSION opaca en Base64URL' })
  @IsString()
  @Matches(VERSION)
  version!: string;
}

export class CommandResponseDto {
  @ApiProperty() incidenciaId!: number;
  @ApiProperty({ description: 'ROWVERSION opaca en Base64URL' }) version!: string;
}

export class SolicitudCommandResponseDto {
  @ApiProperty() solicitudId!: number;
  @ApiPropertyOptional() incidenciaId?: number;
  @ApiPropertyOptional({ description: 'ROWVERSION opaca en Base64URL' }) version?: string;
}

export class CambioEstadoResponseDto {
  @ApiProperty() cambioEstadoId!: number;
  @ApiProperty() secuencia!: number;
  @ApiProperty({ enum: estados }) estado!: string;
  @ApiProperty({ format: 'date-time' }) fecha!: string;
}

export class AjustePrioridadResponseDto {
  @ApiProperty() determinacionPrioridadId!: number;
  @ApiProperty() secuencia!: number;
  @ApiProperty({ enum: prioridades }) prioridad!: string;
  @ApiProperty({ enum: ['AJUSTE_MANUAL'] }) tipo!: string;
  @ApiProperty({ format: 'date-time' }) fecha!: string;
}

export class ClasificacionResponseDto {
  @ApiProperty() clasificacionIncidenciaId!: number;
  @ApiProperty() codigo!: string;
  @ApiProperty() nombre!: string;
  @ApiProperty({ type: String, nullable: true }) descripcion!: string | null;
  @ApiProperty({ enum: ['ACTIVO', 'INACTIVO'] }) estado!: string;
  @ApiProperty({ description: 'ROWVERSION opaca en Base64URL' }) version!: string;
}

export class ClasificacionCommandResponseDto {
  @ApiProperty() clasificacionIncidenciaId!: number;
  @ApiProperty({ description: 'ROWVERSION opaca en Base64URL' }) version!: string;
}

export class PaginationMetadataDto {
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
  @ApiProperty() totalItems!: number;
  @ApiProperty() totalPages!: number;
}

export class UnidadSolicitanteResponseDto {
  @ApiProperty() unidadId!: number;
  @ApiProperty() nombre!: string;
}

export class ClasificacionResumenResponseDto {
  @ApiProperty() clasificacionIncidenciaId!: number;
  @ApiProperty() codigo!: string;
  @ApiProperty() nombre!: string;
}

export class IncidenciaResumenResponseDto {
  @ApiProperty() incidenciaId!: number;
  @ApiProperty() codigo!: string;
  @ApiProperty() solicitudId!: number;
  @ApiProperty({ type: Number, nullable: true }) bienTecnologicoId!: number | null;
  @ApiProperty({ type: String, nullable: true }) referenciaOriginalBien!: string | null;
  @ApiProperty() problema!: string;
  @ApiProperty({ enum: impactos }) impacto!: string;
  @ApiProperty({ enum: severidades }) severidad!: string;
  @ApiProperty({ type: String, nullable: true }) observaciones!: string | null;
  @ApiProperty({ type: () => ClasificacionResumenResponseDto })
  clasificacion!: ClasificacionResumenResponseDto;
  @ApiProperty({ type: () => UnidadSolicitanteResponseDto })
  unidadSolicitante!: UnidadSolicitanteResponseDto;
  @ApiProperty({ enum: estados, nullable: true }) estadoActual!: string | null;
  @ApiProperty({ type: Number, nullable: true }) secuenciaEstadoActual!: number | null;
  @ApiProperty({ enum: prioridades, nullable: true }) prioridadActual!: string | null;
  @ApiProperty({ type: Number, nullable: true }) secuenciaPrioridadActual!: number | null;
  @ApiProperty({ enum: ['CALCULADA', 'AJUSTE_MANUAL'], nullable: true })
  tipoDeterminacionPrioridadActual!: string | null;
  @ApiProperty({ description: 'ROWVERSION opaca en Base64URL' }) version!: string;
}

export class SolicitudResumenResponseDto {
  @ApiProperty() solicitudId!: number;
  @ApiProperty({ type: String, nullable: true }) referenciasExternas!: string | null;
  @ApiProperty({ format: 'date-time' }) fechaRecepcion!: string;
  @ApiProperty() asunto!: string;
  @ApiProperty() descripcion!: string;
  @ApiProperty({ type: Number, nullable: true }) personaSolicitanteId!: number | null;
  @ApiProperty({ type: String, nullable: true }) remitenteSnapshot!: string | null;
  @ApiProperty({ type: String, nullable: true }) observaciones!: string | null;
  @ApiProperty() cantidadIncidencias!: number;
  @ApiProperty({ type: () => UnidadSolicitanteResponseDto })
  unidadSolicitante!: UnidadSolicitanteResponseDto;
  @ApiProperty({ description: 'ROWVERSION opaca en Base64URL' }) version!: string;
}

export class SolicitudDetalleResponseDto extends SolicitudResumenResponseDto {
  @ApiProperty({ type: () => [IncidenciaResumenResponseDto] })
  incidencias!: IncidenciaResumenResponseDto[];
}

export class IncidenciaDetalleResponseDto extends IncidenciaResumenResponseDto {
  @ApiProperty({ type: () => SolicitudResumenResponseDto }) solicitud!: SolicitudResumenResponseDto;
  @ApiProperty({ type: () => [HistorialEstadoIncidenciaResponseDto] })
  historialEstado!: HistorialEstadoIncidenciaResponseDto[];
  @ApiProperty({ type: () => [HistorialPrioridadIncidenciaResponseDto] })
  historialPrioridad!: HistorialPrioridadIncidenciaResponseDto[];
}

export class HistorialEstadoIncidenciaResponseDto {
  @ApiProperty() cambioEstadoId!: number;
  @ApiProperty() incidenciaId!: number;
  @ApiProperty() secuencia!: number;
  @ApiProperty({ enum: estados, nullable: true }) estadoAnterior!: string | null;
  @ApiProperty({ enum: estados }) estadoNuevo!: string;
  @ApiProperty({ format: 'date-time' }) fecha!: string;
  @ApiProperty({ type: String, nullable: true }) motivo!: string | null;
  @ApiProperty({ type: String, nullable: true }) observaciones!: string | null;
}

export class HistorialPrioridadIncidenciaResponseDto {
  @ApiProperty() determinacionPrioridadId!: number;
  @ApiProperty() incidenciaId!: number;
  @ApiProperty() secuencia!: number;
  @ApiProperty({ enum: ['CALCULADA', 'AJUSTE_MANUAL'] }) tipo!: string;
  @ApiProperty({ enum: ['NORMAL', 'ALTA', 'CRITICA'] }) criticidadSnapshot!: string;
  @ApiProperty({ enum: impactos }) impactoSnapshot!: string;
  @ApiProperty({ enum: severidades }) severidadSnapshot!: string;
  @ApiProperty({ enum: prioridades }) prioridadSnapshot!: string;
  @ApiProperty({ type: Number, nullable: true }) reglaPoliticaPrioridadId!: number | null;
  @ApiProperty({ type: String, nullable: true }) motivoAjuste!: string | null;
  @ApiProperty({ format: 'date-time' }) fecha!: string;
}

export class SolicitudesPageResponseDto {
  @ApiProperty({ type: () => [SolicitudResumenResponseDto] }) items!: SolicitudResumenResponseDto[];
  @ApiProperty({ type: () => PaginationMetadataDto }) pagination!: PaginationMetadataDto;
}

export class IncidenciasPageResponseDto {
  @ApiProperty({ type: () => [IncidenciaResumenResponseDto] })
  items!: IncidenciaResumenResponseDto[];
  @ApiProperty({ type: () => PaginationMetadataDto }) pagination!: PaginationMetadataDto;
}
