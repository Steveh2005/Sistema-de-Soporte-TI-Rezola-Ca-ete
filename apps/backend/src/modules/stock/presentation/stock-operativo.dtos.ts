import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
const tipos = [
  'ENTRADA',
  'ENTREGA',
  'SALIDA',
  'DEVOLUCION',
  'TRASLADO',
  'AJUSTE',
] as const;
type TipoMovimientoComponente = (typeof tipos)[number];
export class CrearUnidadComponenteDto {
  @Type(() => Number) @IsInt() @Min(1) componenteId!: number;
  @IsOptional() @IsString() @MaxLength(100) codigo?: string;
  @IsOptional() @IsString() @MaxLength(150) serie?: string;
  @IsOptional() @IsIn(['NORMAL', 'REGULAR', 'DE_BAJA']) estado?: 'NORMAL' | 'REGULAR' | 'DE_BAJA';
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
export class RegistrarMovimientoComponenteDto {
  @Type(() => Number) @IsInt() @Min(1) componenteId!: number;
  @IsIn(tipos) tipo!: TipoMovimientoComponente;
  @Type(() => Number) @IsNumber() @Min(0.0001) cantidad!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) unidadComponenteId?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) ubicacionOrigenId?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) ubicacionDestinoId?: number;
  @IsString() fechaEfectiva!: string;
  @IsOptional() @IsString() @MaxLength(500) procedencia?: string;
  @IsOptional() @IsString() @MaxLength(1000) motivo?: string;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
