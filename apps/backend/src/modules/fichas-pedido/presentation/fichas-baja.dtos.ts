import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CAUSALES = [
  'EXCEDENCIA',
  'OBSOLESCENCIA_TECNICA',
  'REPARACION_ONEROSA',
  'SINIESTRO_DESTRUCCION',
  'REPOSICION',
  'CHATARRA',
  'RAEE',
  'OTROS',
] as const;
export class CausalFichaBajaDto {
  @IsIn(CAUSALES) codigo!: (typeof CAUSALES)[number];
  @IsOptional() @IsString() @MaxLength(1000) detalleOtros?: string;
}
export class FichaBajaDto {
  @Matches(DATE) fechaEvaluacion!: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) bienTecnologicoId?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) componenteAccesorioId?: number;
  @IsOptional() @IsString() @MaxLength(300) identificacionManual?: string;
  @IsOptional() @IsString() @MaxLength(2000) caracteristicasManual?: string;
  @IsOptional() @IsString() @MaxLength(4000) diagnostico?: string;
  @IsOptional() @IsString() @MaxLength(4000) justificacionBaja?: string;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
  @IsIn(['DAR_DE_BAJA', 'RECUPERAR', 'REASIGNAR']) recomendacion!: string;
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CausalFichaBajaDto)
  causales!: CausalFichaBajaDto[];
}
export class ActualizarFichaBajaDto extends FichaBajaDto {
  @IsString() @Matches(/^[A-Za-z0-9_-]{11}$/) version!: string;
}
