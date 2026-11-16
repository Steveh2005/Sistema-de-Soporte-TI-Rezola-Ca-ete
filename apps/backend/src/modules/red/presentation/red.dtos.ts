import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { VersionCommandDto } from '../../organizacion/presentation/organizacion.dtos';

const estados = ['ACTIVA', 'INACTIVA'];
const estadosPool = ['ACTIVO', 'INACTIVO'];
const familias = ['IPV4', 'IPV6'];
const estadosIp = ['HABILITADA', 'FUERA_DE_USO'];
const tiposInterfaz = ['ETHERNET', 'WIFI', 'OTRA'];
const tiposAsignacion = ['ESTATICA', 'DHCP', 'RESERVA_DHCP'];
export class CrearVlanDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(4094) tag!: number;
  @IsString() @IsNotEmpty() @MaxLength(150) nombre!: string;
  @IsOptional() @IsString() @MaxLength(1000) descripcion?: string;
  @IsOptional() @IsIn(estados) estado?: string;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
export class CrearRegistroInventarioSimpleDto {
  @IsString() @IsNotEmpty() @MaxLength(45) ip!: string;
  @IsString() @IsNotEmpty() @MaxLength(17) mac!: string;
  @Type(() => Number) @IsInt() @Min(1) dependenciaId!: number;
  @Type(() => Number) @IsInt() @Min(1) ambienteId!: number;
  @Type(() => Number) @IsInt() @Min(1) usuarioId!: number;
}
export class ActualizarVlanDto extends VersionCommandDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(4094) tag?: number;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(150) nombre?: string;
  @IsOptional() @IsString() @MaxLength(1000) descripcion?: string | null;
  @IsOptional() @IsIn(estados) estado?: string;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string | null;
}
export class CrearSubredDto {
  @Type(() => Number) @IsInt() @Min(1) vlanId!: number;
  @IsIn(familias) familia!: string;
  @IsString() @IsNotEmpty() @MaxLength(45) direccionRed!: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(128) prefijo!: number;
  @IsOptional() @IsString() @MaxLength(45) gateway?: string;
  @IsOptional() @IsString() @MaxLength(1000) descripcion?: string;
  @IsOptional() @IsIn(estados) estado?: string;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
export class CrearPoolDto {
  @Type(() => Number) @IsInt() @Min(1) subredIpId!: number;
  @IsString() @IsNotEmpty() @MaxLength(150) nombre!: string;
  @IsString() @MaxLength(45) direccionInicio!: string;
  @IsString() @MaxLength(45) direccionFin!: string;
  @IsOptional() @IsString() @MaxLength(500) proposito?: string;
  @IsOptional() @IsIn(estadosPool) estado?: string;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
export class CrearDireccionDto {
  @Type(() => Number) @IsInt() @Min(1) subredIpId!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) poolDireccionIpId?: number;
  @IsString() @MaxLength(45) direccion!: string;
  @IsOptional() @IsString() @MaxLength(500) proposito?: string;
  @IsOptional() @IsBoolean() esAsignableBien?: boolean;
  @IsOptional() @IsIn(estadosIp) estadoAdministrativo?: string;
  @IsOptional() @IsString() @MaxLength(1000) motivo?: string;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
export class CrearInterfazDto {
  @Type(() => Number) @IsInt() @Min(1) bienId!: number;
  @IsIn(tiposInterfaz) tipo!: string;
  @IsString() @IsNotEmpty() @MaxLength(150) nombreReferencia!: string;
  @IsOptional() @IsString() @MaxLength(17) mac?: string;
  @IsOptional() @IsString() @MaxLength(100) macLegacyRef?: string;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
export class CrearAsignacionDto {
  @Type(() => Number) @IsInt() @Min(1) interfazRedBienId!: number;
  @IsIn(tiposAsignacion) tipo!: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) direccionIpId?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) poolDireccionIpId?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) subredIpId?: number;
  @IsString() vigenteDesde!: string;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
export class FinalizarAsignacionRedDto extends VersionCommandDto {
  @IsString() vigenteHasta!: string;
  @IsString() @IsNotEmpty() @MaxLength(1000) motivoFin!: string;
}
export class ActualizarRedDto extends VersionCommandDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(4094) tag?: number;
  @IsOptional() @IsString() @MaxLength(150) nombre?: string;
  @IsOptional() @IsString() @MaxLength(1000) descripcion?: string | null;
  @IsOptional() @IsIn(estados) estado?: string;
  @IsOptional() @IsIn(estadosPool) estadoPool?: string;
  @IsOptional() @IsIn(estadosIp) estadoAdministrativo?: string;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string | null;
  @IsOptional() @IsString() @MaxLength(500) proposito?: string | null;
  @IsOptional() @IsBoolean() esAsignableBien?: boolean;
  @IsOptional() @IsString() @MaxLength(1000) motivo?: string | null;
  @IsOptional() @IsString() @MaxLength(150) nombreReferencia?: string;
  @IsOptional() @IsString() @MaxLength(17) mac?: string | null;
  @IsOptional() @IsString() @MaxLength(100) macLegacyRef?: string | null;
}
