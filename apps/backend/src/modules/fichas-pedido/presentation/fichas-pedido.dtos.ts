import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export class FichasPedidoQueryDto {
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @IsIn([10, 25, 50, 100]) pageSize = 25;
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) unidadId?: number;
  @IsOptional() @IsIn(['PENDIENTE', 'EN_PROCESO', 'ATENDIDO']) estado?: string;
}
export class FichaPedidoMultipartDto {
  @ApiPropertyOptional({ description: 'JSON con los campos de la plantilla del pedido.' }) @IsOptional() @IsString() @MaxLength(20000) contenidoPedido?: string;
  @ApiProperty() @IsString() @MaxLength(100) numeroDocumento!: string;
  @ApiProperty() @IsString() @MaxLength(100) numeroExpediente!: string;
  @ApiProperty() @Matches(DATE) fechaEmision!: string;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @Matches(DATE) fechaAprobacionFisica?: string;
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) unidadId!: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) personaId?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) incidenciaId?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
export class ActualizarFichaPedidoMultipartDto extends FichaPedidoMultipartDto {
  @ApiProperty() @IsString() @Matches(/^[A-Za-z0-9_-]{11}$/) version!: string;
}
export class DecisionRevisionFichaPedidoDto {
  @ApiProperty({ enum: ['APROBADA', 'RECHAZADA'] })
  @IsIn(['APROBADA', 'RECHAZADA'])
  decision!: 'APROBADA' | 'RECHAZADA';
  @ApiPropertyOptional({ nullable: true })
  @IsOptional() @IsString() @MaxLength(1000)
  observaciones?: string | null;
}
