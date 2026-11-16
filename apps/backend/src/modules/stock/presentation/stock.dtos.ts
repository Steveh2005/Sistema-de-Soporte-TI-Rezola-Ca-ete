import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import {
  PaginationQueryDto,
  VersionCommandDto,
} from '../../organizacion/presentation/organizacion.dtos';

const modalidades = ['INDIVIDUAL', 'POR_CANTIDAD'];
const estados = ['ACTIVO', 'INACTIVO'];

export class ComponentesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) tipoId?: number;
}
export class CrearComponenteDto {
  @ApiProperty() @IsInt() @Min(1) tipoId!: number;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsInt() @Min(1) marcaId?: number | null;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsInt() @Min(1) modeloId?: number | null;
  @ApiPropertyOptional({ nullable: true, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  modeloManual?: string | null;
  @ApiProperty({ maxLength: 200 }) @IsString() @IsNotEmpty() @MaxLength(200) denominacion!: string;
  @ApiPropertyOptional({ nullable: true, maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  color?: string | null;
  @ApiProperty({ enum: modalidades }) @IsIn(modalidades) modalidad!: string;
  @ApiPropertyOptional({ enum: estados, default: 'ACTIVO' })
  @IsOptional()
  @IsIn(estados)
  estado?: string;
  @ApiPropertyOptional({ nullable: true, maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
}
export class ActualizarComponenteDto extends VersionCommandDto {
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) tipoId?: number;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsInt() @Min(1) marcaId?: number | null;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsInt() @Min(1) modeloId?: number | null;
  @ApiPropertyOptional({ nullable: true, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  modeloManual?: string | null;
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  denominacion?: string;
  @ApiPropertyOptional({ nullable: true, maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  color?: string | null;
  @ApiPropertyOptional({ enum: modalidades }) @IsOptional() @IsIn(modalidades) modalidad?: string;
  @ApiPropertyOptional({ enum: estados }) @IsOptional() @IsIn(estados) estado?: string;
  @ApiPropertyOptional({ nullable: true, maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
}
export class ComponenteResponseDto {
  @ApiProperty() componenteId!: number;
  @ApiProperty() tipoId!: number;
  @ApiProperty({ type: Number, nullable: true }) marcaId!: number | null;
  @ApiProperty({ type: Number, nullable: true }) modeloId!: number | null;
  @ApiProperty() denominacion!: string;
  @ApiProperty({ type: String, nullable: true }) color!: string | null;
  @ApiProperty({ enum: modalidades }) modalidad!: string;
  @ApiProperty({ enum: estados }) estado!: string;
  @ApiProperty({ type: String, nullable: true }) observaciones!: string | null;
  @ApiProperty() tipoNombre!: string;
  @ApiProperty({ type: String, nullable: true }) marcaNombre!: string | null;
  @ApiProperty({ type: String, nullable: true }) modeloDenominacion!: string | null;
  @ApiProperty() version!: string;
}
export class ComponentesPageResponseDto {
  @ApiProperty({ type: () => [ComponenteResponseDto] }) items!: ComponenteResponseDto[];
  @ApiProperty() pagination!: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}
