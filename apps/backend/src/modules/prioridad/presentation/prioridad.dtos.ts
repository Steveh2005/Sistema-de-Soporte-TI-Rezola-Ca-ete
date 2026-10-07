import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const VERSION = /^[A-Za-z0-9_-]{11}$/;
const estados = ['BORRADOR', 'ACTIVA', 'INACTIVA'] as const;
const criticidades = ['NORMAL', 'ALTA', 'CRITICA'] as const;
const impactos = ['BAJO', 'MEDIO', 'ALTO'] as const;
const severidades = ['BAJA', 'MEDIA', 'ALTA'] as const;
const prioridades = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'] as const;

export class VersionPoliticaDto {
  @ApiProperty({ description: 'ROWVERSION opaca en Base64URL' })
  @IsString()
  @Matches(VERSION)
  version!: string;
}

export class CrearPoliticaPrioridadDto {
  @ApiProperty({ maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  codigoVersion!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombre!: string;

  @ApiPropertyOptional({ type: String, maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  descripcion?: string | null;

  @ApiPropertyOptional({ type: String, maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
}

export class ActualizarPoliticaPrioridadDto extends CrearPoliticaPrioridadDto {
  @ApiProperty({ description: 'ROWVERSION opaca en Base64URL' })
  @IsString()
  @Matches(VERSION)
  version!: string;
}

export class CrearReglaPrioridadDto {
  @ApiProperty({ enum: criticidades })
  @IsIn(criticidades)
  criticidad!: (typeof criticidades)[number];

  @ApiProperty({ enum: impactos })
  @IsIn(impactos)
  impacto!: (typeof impactos)[number];

  @ApiProperty({ enum: severidades })
  @IsIn(severidades)
  severidad!: (typeof severidades)[number];

  @ApiProperty({ enum: prioridades })
  @IsIn(prioridades)
  prioridadResultante!: (typeof prioridades)[number];
}

export class ActualizarReglaPrioridadDto extends CrearReglaPrioridadDto {
  @ApiProperty({ description: 'ROWVERSION opaca en Base64URL' })
  @IsString()
  @Matches(VERSION)
  version!: string;
}

export class ActivarPoliticaPrioridadDto extends VersionPoliticaDto {}

export class PoliticaPrioridadCommandResponseDto {
  @ApiProperty()
  politicaId!: number;

  @ApiProperty({ description: 'ROWVERSION opaca en Base64URL' })
  version!: string;
}

export class ActivarPoliticaPrioridadResponseDto extends PoliticaPrioridadCommandResponseDto {
  @ApiProperty({ enum: ['ACTIVA'] })
  estado!: string;

  @ApiProperty({ format: 'date-time' })
  vigenteDesde!: string;
}

export class ReglaPrioridadCommandResponseDto {
  @ApiProperty()
  reglaId!: number;

  @ApiProperty({ description: 'ROWVERSION opaca en Base64URL' })
  version!: string;
}

export class ReglaPrioridadResponseDto extends ReglaPrioridadCommandResponseDto {
  @ApiProperty()
  politicaId!: number;

  @ApiProperty({ enum: criticidades })
  criticidad!: string;

  @ApiProperty({ enum: impactos })
  impacto!: string;

  @ApiProperty({ enum: severidades })
  severidad!: string;

  @ApiProperty({ enum: prioridades })
  prioridadResultante!: string;
}

export class PoliticaPrioridadResponseDto extends PoliticaPrioridadCommandResponseDto {
  @ApiProperty()
  codigoVersion!: string;

  @ApiProperty()
  nombre!: string;

  @ApiProperty({ type: String, nullable: true })
  descripcion!: string | null;

  @ApiProperty({ enum: estados })
  estado!: string;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  vigenteDesde!: string | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  vigenteHasta!: string | null;

  @ApiProperty({ type: String, nullable: true })
  observaciones!: string | null;
}

export class PoliticaPrioridadDetalleResponseDto extends PoliticaPrioridadResponseDto {
  @ApiProperty({ type: () => [ReglaPrioridadResponseDto] })
  reglas!: ReglaPrioridadResponseDto[];
}
