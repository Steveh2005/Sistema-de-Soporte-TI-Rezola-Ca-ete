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
} from 'class-validator';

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
