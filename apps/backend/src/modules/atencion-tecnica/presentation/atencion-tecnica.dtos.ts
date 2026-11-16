import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { VersionCommandDto } from '../../organizacion/presentation/organizacion.dtos';
const subtipos = ['MANTENIMIENTO', 'EVALUACION'];
const tipos = ['PREVENTIVO', 'CORRECTIVO'];
const recomendaciones = ['DAR_DE_BAJA', 'RECUPERAR', 'REASIGNAR'];
export class CrearAtencionTecnicaDto {
  @Type(() => Number) @IsInt() @Min(1) bienId!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) incidenciaId?: number;
  @IsIn(subtipos) subtipo!: 'MANTENIMIENTO' | 'EVALUACION';
}
export class GuardarMantenimientoDto extends VersionCommandDto {
  @IsIn(tipos) tipo!: 'PREVENTIVO' | 'CORRECTIVO';
  @IsString() @IsNotEmpty() @MaxLength(4000) diagnostico!: string;
  @IsString() @IsNotEmpty() @MaxLength(4000) trabajoRealizado!: string;
  @IsString() @IsNotEmpty() @MaxLength(4000) resultadoTecnico!: string;
  @IsOptional() @IsString() @MaxLength(1000) recomendacion?: string;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
export class GuardarEvaluacionDto extends VersionCommandDto {
  @IsString() @IsNotEmpty() @MaxLength(4000) resultadoTecnico!: string;
  @IsString() @IsNotEmpty() @MaxLength(4000) fundamentacion!: string;
  @IsIn(recomendaciones) recomendacion!: 'DAR_DE_BAJA' | 'RECUPERAR' | 'REASIGNAR';
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
export class RegistrarUsoComponenteDto extends VersionCommandDto {
  @Type(() => Number) @IsInt() @Min(1) componenteId!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) unidadComponenteId?: number;
  @Type(() => Number) @Min(0.0001) cantidad!: number;
  @Type(() => Number) @IsInt() @Min(1) ubicacionOrigenId!: number;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
