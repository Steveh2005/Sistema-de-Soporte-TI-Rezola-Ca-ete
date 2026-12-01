import { IsDateString, IsIn, IsInt, IsOptional, Matches } from 'class-validator';

export class AgregarPersonaHorarioDto {
  @IsOptional() @IsInt() personaId?: number;
  @IsOptional() @IsIn(['NOMBRADO', 'CAS', 'LOCADOR']) regimen?: 'NOMBRADO' | 'CAS' | 'LOCADOR';
  @IsOptional() @IsInt() unidadOrganizacionalId?: number;
}

export class ActualizarTurnoHorarioDto {
  @IsDateString() fecha!: string;
  @IsIn(['HN', 'M', 'T', 'MT', 'N', 'VAC']) codigoTurno!: 'HN' | 'M' | 'T' | 'MT' | 'N' | 'VAC';
  @IsOptional() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) horaInicio?: string;
  @IsOptional() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) horaFin?: string;
}
