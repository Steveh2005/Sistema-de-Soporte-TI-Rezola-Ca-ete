import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export class FichaSoporteDto {
  @Matches(DATE) fechaIntervencion!: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) bienTecnologicoId?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) componenteAccesorioId?: number;
  @IsOptional() @IsString() @MaxLength(300) identificacionManual?: string;
  @IsOptional() @IsString() @MaxLength(2000) caracteristicasManual?: string;
  @IsOptional() @IsString() @MaxLength(4000) problemaReportado?: string;
  @IsOptional() @IsString() @MaxLength(4000) diagnostico?: string;
  @IsOptional() @IsString() @MaxLength(4000) trabajoRealizado?: string;
  @IsOptional() @IsString() @MaxLength(4000) solucionResultado?: string;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
export class ActualizarFichaSoporteDto extends FichaSoporteDto {
  @IsString() @Matches(/^[A-Za-z0-9_-]{11}$/) version!: string;
}
