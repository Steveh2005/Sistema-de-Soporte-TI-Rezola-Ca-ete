import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
export class ProductoDto {
  @IsString() @MaxLength(200) nombre!: string;
  @IsIn(['LIBRE', 'CONTROLADO']) regimenControl!: 'LIBRE' | 'CONTROLADO';
  @IsOptional() @IsString() @MaxLength(1000) descripcion?: string;
}
export class VersionDto {
  @Type(() => Number) @IsInt() @Min(1) productoId!: number;
  @IsString() @MaxLength(100) etiqueta!: string;
  @IsOptional() @IsString() fechaPublicacion?: string;
}
export class LicenciaDto {
  @Type(() => Number) @IsInt() @Min(1) productoId!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) versionId?: number;
  @Type(() => Number) @IsInt() @Min(1) cantidadDerechos!: number;
  @IsIn(['PERPETUA', 'TEMPORAL']) modalidad!: 'PERPETUA' | 'TEMPORAL';
  @IsOptional() @IsString() fechaInicio?: string;
  @IsOptional() @IsString() fechaFin?: string;
  @IsOptional() @IsString() @MaxLength(300) referenciaCompra?: string;
}
export class AsignarLicenciaDto {
  @Type(() => Number) @IsInt() @Min(1) bienId!: number;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
export class LiberarLicenciaDto {
  @IsString() @MaxLength(1000) motivoLiberacion!: string;
}
export class InstalarSoftwareDto {
  @Type(() => Number) @IsInt() @Min(1) bienId!: number;
  @Type(() => Number) @IsInt() @Min(1) versionId!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) asignacionLicenciaId?: number;
  @IsOptional() @IsString() fechaInstalacion?: string;
}
