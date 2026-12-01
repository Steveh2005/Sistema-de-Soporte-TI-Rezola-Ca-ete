import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Min,
  IsEmail,
  IsIn,
  IsDateString,
  IsNotEmpty,
} from 'class-validator';

export class CrearUsuarioConPersonaDto {
  @IsString() @IsNotEmpty() @MaxLength(100) nombres!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) apellidoPaterno!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) apellidoMaterno!: string;
  @IsString() @IsNotEmpty() @MaxLength(20) dni!: string;
  @IsDateString() fechaNacimiento!: string;
  @IsEmail() @MaxLength(254) correoElectronico!: string;
  @IsString() @IsNotEmpty() @MaxLength(30) numeroTelefonico!: string;
  @IsIn(['NOMBRADO', 'CAS', 'LOCADOR']) regimenLaboral!: 'NOMBRADO' | 'CAS' | 'LOCADOR';
  @IsString() @Length(1, 100) nombreUsuario!: string;
  @IsArray() @ArrayMinSize(1) @Type(() => Number) @IsInt({ each: true }) @Min(1, { each: true }) rolIds!: number[];
}

export class CrearCuentaDto {
  @Type(() => Number) @IsInt() @Min(1) personaId!: number;
  @IsString() @Length(1, 100) nombreUsuario!: string;
  @IsArray()
  @ArrayMinSize(1)
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  rolIds!: number[];
}

export class CambiarEstadoCuentaDto {
  @IsString() @Length(11, 12) version!: string;
  @IsString() @IsOptional() @MaxLength(500) motivo?: string;
}

export class AsignarRolCuentaDto {
  @IsInt() @Min(1) rolId!: number;
  @IsString() @IsOptional() @MaxLength(500) motivo?: string;
}

export class ActualizarRolesCuentaDto {
  @IsString() @Length(11, 12) version!: string;
  @IsArray()
  @ArrayMinSize(1)
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  rolIds!: number[];
  @IsString() @IsOptional() @MaxLength(500) motivo?: string;
}

export class PasswordTemporalResponseDto {
  @ApiProperty() cuentaId!: number;
  @ApiProperty() passwordTemporal!: string;
  @ApiProperty({ format: 'date-time' }) fechaExpiracionTemporal!: Date;
}
