import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDefined,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  PaginationQueryDto,
  VersionCommandDto,
} from '../../organizacion/presentation/organizacion.dtos';

const conditions = ['OPERATIVO', 'INOPERATIVO'];
const technicalStates = ['BUENO', 'REGULAR', 'MALO_POR_REPARAR', 'MALO_PARA_BAJA'];
const assetStates = ['ACTIVO', 'BAJA_RECOMENDADA'];
const validationStates = ['PENDIENTE_VALIDACION', 'VALIDADO', 'ANULADO'];

export class ModelosQueryDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) tipoId?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) marcaId?: number;
}
export class CaracteristicaValorDto {
  @ApiProperty() @IsInt() @Min(1) caracteristicaId!: number;
  @ApiProperty({ oneOf: [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }] })
  @IsDefined()
  valor!: unknown;
  @ApiPropertyOptional({ description: 'ROWVERSION opaca del valor existente en Base64URL' })
  @IsOptional()
  @IsString()
  version?: string;
}
export class CrearBienDto {
  @ApiProperty() @IsInt() @Min(1) tipoId!: number;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsInt() @Min(1) marcaId?: number | null;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsInt() @Min(1) modeloId?: number | null;
  @ApiPropertyOptional({ maxLength: 200, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  modeloManual?: string | null;
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  descripcionInstitucional!: string;
  @ApiPropertyOptional({ maxLength: 100, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  color?: string | null;
  @ApiPropertyOptional({ format: 'date', nullable: true })
  @IsOptional()
  @IsString()
  fechaAdquisicion?: string | null;
  @ApiProperty({ enum: conditions }) @IsIn(conditions) condicion!: string;
  @ApiProperty({ enum: technicalStates }) @IsIn(technicalStates) estadoTecnico!: string;
  @ApiProperty({ enum: assetStates }) @IsIn(assetStates) estadoPatrimonial!: string;
  @ApiPropertyOptional({ enum: validationStates, default: 'PENDIENTE_VALIDACION' })
  @IsOptional()
  @IsIn(validationStates)
  estadoValidacion?: string;
  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
  @ApiPropertyOptional({ maxLength: 200, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  codigoPatrimonial?: string | null;
  @ApiPropertyOptional({ maxLength: 200, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  numeroSerie?: string | null;
  @ApiPropertyOptional({ maxLength: 200, nullable: true, description: 'Identificador opcional de inventario' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  codigoInventario?: string | null;
  @ApiPropertyOptional({ type: CaracteristicaValorDto, isArray: true })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CaracteristicaValorDto)
  caracteristicas?: CaracteristicaValorDto[];
}
export class ActualizarBienDto extends VersionCommandDto {
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) tipoId?: number;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsInt() @Min(1) marcaId?: number | null;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsInt() @Min(1) modeloId?: number | null;
  @ApiPropertyOptional({ maxLength: 200, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  modeloManual?: string | null;
  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  descripcionInstitucional?: string;
  @ApiPropertyOptional({ maxLength: 100, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  color?: string | null;
  @ApiPropertyOptional({ format: 'date', nullable: true })
  @IsOptional()
  @IsString()
  fechaAdquisicion?: string | null;
  @ApiPropertyOptional({ enum: conditions }) @IsOptional() @IsIn(conditions) condicion?: string;
  @ApiPropertyOptional({ enum: technicalStates })
  @IsOptional()
  @IsIn(technicalStates)
  estadoTecnico?: string;
  @ApiPropertyOptional({ enum: assetStates })
  @IsOptional()
  @IsIn(assetStates)
  estadoPatrimonial?: string;
  @ApiPropertyOptional({ enum: validationStates })
  @IsOptional()
  @IsIn(validationStates)
  estadoValidacion?: string;
  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
  @ApiPropertyOptional({ type: CaracteristicaValorDto, isArray: true })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CaracteristicaValorDto)
  caracteristicas?: CaracteristicaValorDto[];
}

export class CaracteristicaValorResponseDto {
  @ApiProperty() valorId!: number;
  @ApiProperty() caracteristicaId!: number;
  @ApiProperty({ oneOf: [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }] })
  valor!: string | number | boolean;
  @ApiProperty({ description: 'ROWVERSION opaca Base64URL' }) version!: string;
}

export class BienTecnologicoResponseDto {
  @ApiProperty() bienId!: number;
  @ApiProperty() tipoId!: number;
  @ApiProperty({ type: Number, nullable: true }) marcaId!: number | null;
  @ApiProperty({ type: Number, nullable: true }) modeloId!: number | null;
  @ApiProperty() descripcionInstitucional!: string;
  @ApiProperty({ type: String, nullable: true }) color!: string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true }) fechaAdquisicion!: string | null;
  @ApiProperty({ enum: conditions }) condicion!: string;
  @ApiProperty({ enum: technicalStates }) estadoTecnico!: string;
  @ApiProperty({ enum: assetStates }) estadoPatrimonial!: string;
  @ApiProperty({ enum: validationStates }) estadoValidacion!: string;
  @ApiProperty({ type: String, nullable: true }) observaciones!: string | null;
  @ApiProperty() tipoNombre!: string;
  @ApiProperty({ type: String, nullable: true }) marcaNombre!: string | null;
  @ApiProperty({ type: String, nullable: true }) modeloDenominacion!: string | null;
  @ApiProperty({ type: () => [CaracteristicaValorResponseDto] })
  caracteristicas!: CaracteristicaValorResponseDto[];
  @ApiProperty({ description: 'ROWVERSION opaca Base64URL' }) version!: string;
}

export class BienTecnologicoResumenResponseDto {
  @ApiProperty() bienId!: number;
  @ApiProperty({ type: String, nullable: true }) codigoPatrimonial!: string | null;
  @ApiProperty() descripcionInstitucional!: string;
  @ApiProperty({ enum: conditions }) condicion!: string;
  @ApiProperty({ enum: technicalStates }) estadoTecnico!: string;
  @ApiProperty({ enum: assetStates }) estadoPatrimonial!: string;
  @ApiProperty({ enum: validationStates }) estadoValidacion!: string;
  @ApiProperty() tipoNombre!: string;
  @ApiProperty({ type: String, nullable: true }) marcaNombre!: string | null;
  @ApiProperty({ type: String, nullable: true }) modeloDenominacion!: string | null;
  @ApiProperty({ description: 'ROWVERSION opaca Base64URL' }) version!: string;
}

export class PaginationMetadataDto {
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
  @ApiProperty() totalItems!: number;
  @ApiProperty() totalPages!: number;
}

export class BienesPageResponseDto {
  @ApiProperty({ type: () => [BienTecnologicoResumenResponseDto] })
  items!: BienTecnologicoResumenResponseDto[];
  @ApiProperty({ type: () => PaginationMetadataDto }) pagination!: PaginationMetadataDto;
}

export class TipoElementoTecnologicoResponseDto {
  @ApiProperty() tipoId!: number;
  @ApiProperty() codigo!: string;
  @ApiProperty() nombre!: string;
}

export class MarcaResponseDto {
  @ApiProperty() marcaId!: number;
  @ApiProperty() nombre!: string;
}

export class ModeloTecnologicoResponseDto {
  @ApiProperty() modeloId!: number;
  @ApiProperty() tipoId!: number;
  @ApiProperty() marcaId!: number;
  @ApiProperty() denominacion!: string;
}

export class OpcionCaracteristicaResponseDto {
  @ApiProperty() opcionId!: number;
  @ApiProperty() codigo!: string;
  @ApiProperty() nombre!: string;
}

export class ConfiguracionCaracteristicaResponseDto {
  @ApiProperty() caracteristicaId!: number;
  @ApiProperty() codigo!: string;
  @ApiProperty() nombre!: string;
  @ApiProperty({ enum: ['TEXTO', 'ENTERO', 'DECIMAL', 'BOOLEANO', 'FECHA', 'OPCION'] })
  tipoValor!: string;
  @ApiProperty({ type: Number, nullable: true }) unidadMedidaId!: number | null;
  @ApiProperty({ type: String, nullable: true }) unidadMedidaCodigo!: string | null;
  @ApiProperty({ type: String, nullable: true }) unidadMedidaNombre!: string | null;
  @ApiProperty() esObligatoria!: boolean;
  @ApiProperty() orden!: number;
  @ApiProperty({ type: () => [OpcionCaracteristicaResponseDto] })
  opciones!: OpcionCaracteristicaResponseDto[];
}
export class AbrirIdentificadorDto {
  @ApiProperty() @IsInt() @Min(1) tipoIdentificadorBienId!: number;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(200) valor!: string;
  @ApiProperty({ format: 'date-time' }) @IsDateString() vigenteDesde!: string;
  @ApiPropertyOptional({ minimum: 2000, maximum: 9999 }) @IsOptional() @IsInt() @Min(2000) periodoAnual?: number;
}
export class CerrarIdentificadorDto extends VersionCommandDto {
  @ApiProperty({ format: 'date-time' }) @IsDateString() fechaCierre!: string;
}
export class ReemplazarIdentificadorDto extends VersionCommandDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(200) valor!: string;
  @ApiProperty({ format: 'date-time' }) @IsDateString() fechaEfectiva!: string;
}
export class TipoIdentificadorBienResponseDto {
  @ApiProperty() tipoIdentificadorBienId!: number;
  @ApiProperty() codigo!: string;
  @ApiProperty() nombre!: string;
  @ApiProperty({ enum: ['NINGUNA', 'GLOBAL', 'ANUAL'] }) alcanceUnicidad!: string;
  @ApiProperty({ enum: ['ACTIVO', 'INACTIVO'] }) estado!: string;
  @ApiProperty({ description: 'ROWVERSION opaca codificada en Base64URL.' }) version!: string;
}
export class IdentificadorBienResponseDto {
  @ApiProperty() identificadorId!: number;
  @ApiProperty() tipoIdentificadorBienId!: number;
  @ApiProperty() tipoCodigo!: string;
  @ApiProperty() tipoNombre!: string;
  @ApiProperty({ enum: ['NINGUNA', 'GLOBAL', 'ANUAL'] }) alcanceUnicidad!: string;
  @ApiPropertyOptional() periodoAnual?: number | null;
  @ApiProperty() valor!: string;
  @ApiProperty({ format: 'date-time' }) vigenteDesde!: string;
  @ApiPropertyOptional({ format: 'date-time', nullable: true }) vigenteHasta!: string | null;
  @ApiProperty({ enum: ['ACTIVO', 'INACTIVO'] }) tipoEstado!: string;
  @ApiProperty({ description: 'ROWVERSION opaca codificada en Base64URL.' }) version!: string;
}
export class IdentificadorBienCommandResponseDto {
  @ApiProperty() identificadorId!: number;
  @ApiPropertyOptional({ format: 'date-time' }) vigenteHasta?: string;
  @ApiProperty({ description: 'ROWVERSION opaca codificada en Base64URL.' }) version!: string;
}
export class AsignacionBienDto {
  @ApiProperty({ enum: ['INDIVIDUAL', 'UNIDAD_ORGANIZACIONAL'] })
  @IsIn(['INDIVIDUAL', 'UNIDAD_ORGANIZACIONAL'])
  modalidad!: string;
  @ApiProperty() @IsInt() @Min(1) unidadOrganizacionalId!: number;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsInt() @Min(1) personaId?: number | null;
  @ApiProperty({ format: 'date-time' }) @IsDateString() vigenteDesde!: string;
  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
}
export class CerrarAsignacionBienDto extends VersionCommandDto {
  @ApiProperty({ format: 'date-time' }) @IsDateString() fechaCierre!: string;
}
export class ReasignarAsignacionBienDto extends VersionCommandDto {
  @ApiProperty({ enum: ['INDIVIDUAL', 'UNIDAD_ORGANIZACIONAL'] })
  @IsIn(['INDIVIDUAL', 'UNIDAD_ORGANIZACIONAL'])
  modalidad!: string;
  @ApiProperty() @IsInt() @Min(1) unidadOrganizacionalId!: number;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsInt() @Min(1) personaId?: number | null;
  @ApiProperty({ format: 'date-time' }) @IsDateString() fechaEfectiva!: string;
  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
}
export class MovimientoRegularizarDto {
  @ApiProperty() @IsInt() @Min(1) unidadDestinoId!: number;
  @ApiProperty() @IsInt() @Min(1) ubicacionDestinoId!: number;
  @ApiProperty({ format: 'date-time' }) @IsDateString() fechaEfectiva!: string;
  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  motivo?: string | null;
  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
}
export class MovimientoCambiarAmbienteDto {
  @ApiProperty() @IsInt() @Min(1) ubicacionDestinoId!: number;
  @ApiProperty({ format: 'date-time' }) @IsDateString() fechaEfectiva!: string;
  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  motivo?: string | null;
  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
}
export class EntregarBienDto {
  @ApiProperty({ enum: ['INDIVIDUAL', 'UNIDAD_ORGANIZACIONAL'] })
  @IsIn(['INDIVIDUAL', 'UNIDAD_ORGANIZACIONAL'])
  modalidad!: string;
  @ApiProperty() @IsInt() @Min(1) unidadOrganizacionalId!: number;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsInt() @Min(1) personaId?: number | null;
  @ApiProperty() @IsInt() @Min(1) ubicacionDestinoId!: number;
  @ApiProperty({ format: 'date-time' }) @IsDateString() fechaEfectiva!: string;
  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observacionesAsignacion?: string | null;
  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  motivo?: string | null;
  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observacionesMovimiento?: string | null;
}
export class ReasignarMovimientoBienDto extends EntregarBienDto {
  @ApiProperty({ description: 'ROWVERSION opaca de la AsignacionBien vigente en Base64URL.' })
  @IsString()
  @IsNotEmpty()
  version!: string;
}
export class ReferenciaAsignacionBienDto {
  @ApiProperty() unidadOrganizacionalId!: number;
  @ApiProperty() unidadNombre!: string;
  @ApiPropertyOptional({ nullable: true }) personaId!: number | null;
  @ApiPropertyOptional({ nullable: true }) personaNombre!: string | null;
}
export class AsignacionBienResponseDto extends ReferenciaAsignacionBienDto {
  @ApiProperty() asignacionId!: number;
  @ApiProperty({ enum: ['INDIVIDUAL', 'UNIDAD_ORGANIZACIONAL'] }) modalidad!: string;
  @ApiProperty({ format: 'date-time' }) vigenteDesde!: string;
  @ApiPropertyOptional({ format: 'date-time', nullable: true }) vigenteHasta!: string | null;
  @ApiPropertyOptional({ nullable: true }) observaciones!: string | null;
  @ApiProperty({ description: 'ROWVERSION opaca codificada en Base64URL.' }) version!: string;
}
export class AsignacionesBienResponseDto {
  @ApiPropertyOptional({ type: () => AsignacionBienResponseDto, nullable: true })
  actual!: AsignacionBienResponseDto | null;
  @ApiProperty({ type: () => [AsignacionBienResponseDto] }) historial!: AsignacionBienResponseDto[];
}
export class AsignacionBienCommandResponseDto {
  @ApiProperty() asignacionId!: number;
  @ApiPropertyOptional({ format: 'date-time' }) vigenteHasta?: string;
  @ApiProperty({ description: 'ROWVERSION opaca codificada en Base64URL.' }) version!: string;
}
export class ReferenciaMovimientoBienDto {
  @ApiPropertyOptional({ nullable: true }) unidadOrigenId!: number | null;
  @ApiPropertyOptional({ nullable: true }) unidadOrigenNombre!: string | null;
  @ApiPropertyOptional({ nullable: true }) ubicacionOrigenId!: number | null;
  @ApiPropertyOptional({ nullable: true }) ubicacionOrigenNombre!: string | null;
  @ApiProperty() unidadDestinoId!: number;
  @ApiProperty() unidadDestinoNombre!: string;
  @ApiProperty() ubicacionDestinoId!: number;
  @ApiProperty() ubicacionDestinoNombre!: string;
}
export class MovimientoBienResponseDto extends ReferenciaMovimientoBienDto {
  @ApiProperty() movimientoId!: number;
  @ApiProperty() secuencia!: number;
  @ApiProperty({ enum: ['REGULARIZACION_INICIAL', 'CAMBIO_AMBIENTE'] }) tipoMovimiento!: string;
  @ApiProperty({ format: 'date-time' }) fechaEfectiva!: string;
  @ApiProperty({ format: 'date-time' }) fechaRegistro!: string;
  @ApiPropertyOptional({ nullable: true }) motivo!: string | null;
  @ApiPropertyOptional({ nullable: true }) observaciones!: string | null;
}
export class MovimientosBienResponseDto {
  @ApiPropertyOptional({ type: () => MovimientoBienResponseDto, nullable: true })
  situacionActual!: MovimientoBienResponseDto | null;
  @ApiProperty({ type: () => [MovimientoBienResponseDto] }) historial!: MovimientoBienResponseDto[];
}
export class MovimientoBienCommandResponseDto {
  @ApiProperty() movimientoId!: number;
}
export class MovimientoAsignacionCommandResponseDto {
  @ApiProperty() asignacionId!: number;
  @ApiProperty({ description: 'ROWVERSION opaca de la nueva AsignacionBien en Base64URL.' })
  asignacionVersion!: string;
  @ApiProperty() movimientoId!: number;
  @ApiProperty({ format: 'date-time' }) fechaEfectiva!: string;
}
export { PaginationQueryDto };
