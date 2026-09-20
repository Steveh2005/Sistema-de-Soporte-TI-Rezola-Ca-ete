import { ApiProperty } from '@nestjs/swagger';

class PersonaSesionDto {
  @ApiProperty()
  personaId!: number;

  @ApiProperty()
  nombres!: string;

  @ApiProperty()
  apellidos!: string;
}

class RolSesionDto {
  @ApiProperty()
  codigo!: string;

  @ApiProperty()
  nombre!: string;
}

export class SesionActualResponseDto {
  @ApiProperty()
  cuentaId!: number;

  @ApiProperty()
  nombreUsuario!: string;

  @ApiProperty({ type: PersonaSesionDto })
  persona!: PersonaSesionDto;

  @ApiProperty({ type: [RolSesionDto] })
  roles!: RolSesionDto[];

  @ApiProperty({ type: [String] })
  permisos!: string[];

  @ApiProperty()
  debeCambiarPassword!: boolean;
}
