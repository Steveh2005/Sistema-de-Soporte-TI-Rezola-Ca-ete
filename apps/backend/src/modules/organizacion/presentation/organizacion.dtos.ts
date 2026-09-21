import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

const TIMESTAMP_WITH_ZONE = /(?:Z|[+-]\d{2}:\d{2})$/i;
const VERSION_EXAMPLE = 'AAAAAAAAAAE';

export class PaginationQueryDto {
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
  @IsString()
  @MaxLength(200)
  search?: string;
}

export class HistoricalQueryDto extends PaginationQueryDto {
  @ApiProperty({ format: 'date-time', example: '2026-09-20T12:00:00-05:00' })
  @IsString()
  @Matches(TIMESTAMP_WITH_ZONE)
  en!: string;
}

export class VersionCommandDto {
  @ApiProperty({ description: 'ROWVERSION opaca en Base64URL', example: VERSION_EXAMPLE })
  @IsString()
  @IsNotEmpty()
  version!: string;
}

export class CrearUnidadDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  unidadPadreId?: number;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombreOficial!: string;

  @ApiPropertyOptional({ maxLength: 30 })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  tipoUnidad?: string;

  @ApiPropertyOptional({ enum: ['NORMAL', 'ALTA', 'CRITICA'], nullable: true })
  @IsOptional()
  @IsIn(['NORMAL', 'ALTA', 'CRITICA'])
  criticidadConfigurada?: 'NORMAL' | 'ALTA' | 'CRITICA';

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string;
}

export class ActualizarUnidadDto extends VersionCommandDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombreOficial?: string;

  @ApiPropertyOptional({ maxLength: 30, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  tipoUnidad?: string | null;

  @ApiPropertyOptional({ enum: ['NORMAL', 'ALTA', 'CRITICA'], nullable: true })
  @IsOptional()
  @IsIn(['NORMAL', 'ALTA', 'CRITICA', null])
  criticidadConfigurada?: 'NORMAL' | 'ALTA' | 'CRITICA' | null;

  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
}

export class CambiarPadreDto extends VersionCommandDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  padreId?: number | null;
}

export class RegistrarAliasDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  alias!: string;
}

export class CrearUbicacionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  ubicacionPadreId?: number;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombre!: string;

  @ApiProperty({ enum: ['SEDE', 'EDIFICIO', 'PABELLON', 'PISO', 'AMBIENTE'] })
  @IsIn(['SEDE', 'EDIFICIO', 'PABELLON', 'PISO', 'AMBIENTE'])
  tipoUbicacion!: 'SEDE' | 'EDIFICIO' | 'PABELLON' | 'PISO' | 'AMBIENTE';

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string;
}

export class ActualizarUbicacionDto extends VersionCommandDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombre?: string;

  @ApiPropertyOptional({ enum: ['SEDE', 'EDIFICIO', 'PABELLON', 'PISO', 'AMBIENTE'] })
  @IsOptional()
  @IsIn(['SEDE', 'EDIFICIO', 'PABELLON', 'PISO', 'AMBIENTE'])
  tipoUbicacion?: 'SEDE' | 'EDIFICIO' | 'PABELLON' | 'PISO' | 'AMBIENTE';

  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
}

export class AsignarPersonaUnidadDto {
  @ApiProperty()
  @IsInt()
  @Min(1)
  personaId!: number;

  @ApiProperty()
  @IsInt()
  @Min(1)
  unidadId!: number;

  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  cargoReferencia?: string;

  @ApiProperty({ format: 'date-time' })
  @IsString()
  @Matches(TIMESTAMP_WITH_ZONE)
  vigenteDesde!: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsString()
  @Matches(TIMESTAMP_WITH_ZONE)
  vigenteHasta?: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string;
}

export class ReasignarPersonaDto {
  @ApiProperty()
  @IsInt()
  @Min(1)
  unidadId!: number;

  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  cargoReferencia?: string;

  @ApiProperty({ format: 'date-time' })
  @IsString()
  @Matches(TIMESTAMP_WITH_ZONE)
  instante!: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string;
}

export class FinalizarAsignacionDto {
  @ApiProperty({ format: 'date-time' })
  @IsString()
  @Matches(TIMESTAMP_WITH_ZONE)
  vigenteHasta!: string;
}

export class CrearFuncionDto {
  @ApiProperty({ maxLength: 100, pattern: '^[A-Z0-9_]+$' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  codigo!: string;

  @ApiProperty({ maxLength: 150 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre!: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  descripcion?: string;
}

export class ActualizarFuncionDto extends VersionCommandDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre?: string;

  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  descripcion?: string | null;
}

export class AsignarFuncionDto {
  @ApiProperty()
  @IsInt()
  @Min(1)
  personaId!: number;

  @ApiProperty()
  @IsInt()
  @Min(1)
  funcionId!: number;

  @ApiProperty({ enum: ['TITULAR', 'ENCARGADO', 'SUPLENTE'] })
  @IsIn(['TITULAR', 'ENCARGADO', 'SUPLENTE'])
  modalidad!: 'TITULAR' | 'ENCARGADO' | 'SUPLENTE';

  @ApiProperty({ format: 'date-time' })
  @IsString()
  @Matches(TIMESTAMP_WITH_ZONE)
  vigenteDesde!: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsString()
  @Matches(TIMESTAMP_WITH_ZONE)
  vigenteHasta?: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string;
}

export class UnidadResponseDto {
  @ApiProperty() unidadId!: number;
  @ApiProperty({ nullable: true }) unidadPadreId!: number | null;
  @ApiProperty() nombreOficial!: string;
  @ApiProperty({ nullable: true }) tipoUnidad!: string | null;
  @ApiProperty({ enum: ['NORMAL', 'ALTA', 'CRITICA'], nullable: true })
  criticidadConfigurada!: string | null;
  @ApiProperty({ enum: ['ACTIVA', 'INACTIVA'] }) estado!: string;
  @ApiProperty({ nullable: true }) observaciones!: string | null;
  @ApiProperty({ description: 'ROWVERSION opaca Base64URL', example: VERSION_EXAMPLE })
  version!: string;
}

export class UbicacionResponseDto {
  @ApiProperty() ubicacionId!: number;
  @ApiProperty({ nullable: true }) ubicacionPadreId!: number | null;
  @ApiProperty() nombre!: string;
  @ApiProperty({ enum: ['SEDE', 'EDIFICIO', 'PABELLON', 'PISO', 'AMBIENTE'] })
  tipoUbicacion!: string;
  @ApiProperty({ enum: ['ACTIVA', 'INACTIVA'] }) estado!: string;
  @ApiProperty({ nullable: true }) observaciones!: string | null;
  @ApiProperty({ description: 'ROWVERSION opaca Base64URL', example: VERSION_EXAMPLE })
  version!: string;
}

export class FuncionResponseDto {
  @ApiProperty() funcionId!: number;
  @ApiProperty() codigo!: string;
  @ApiProperty() nombre!: string;
  @ApiProperty({ nullable: true }) descripcion!: string | null;
  @ApiProperty({ enum: ['ACTIVA', 'INACTIVA'] }) estado!: string;
  @ApiProperty({ description: 'ROWVERSION opaca Base64URL', example: VERSION_EXAMPLE })
  version!: string;
}
