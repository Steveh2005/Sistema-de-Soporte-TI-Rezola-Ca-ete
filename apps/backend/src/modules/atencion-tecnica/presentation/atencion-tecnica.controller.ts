import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import type { AuthenticatedRequest } from '../../seguridad/presentation/security-context';
import { AtencionTecnicaService } from '../application/atencion-tecnica.service';
import { VersionCommandDto } from '../../organizacion/presentation/organizacion.dtos';
import { AtencionTecnicaExceptionFilter } from './atencion-tecnica-exception.filter';
import {
  CrearAtencionTecnicaDto,
  GuardarEvaluacionDto,
  GuardarMantenimientoDto,
  RegistrarUsoComponenteDto,
} from './atencion-tecnica.dtos';
@UseFilters(AtencionTecnicaExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@Controller('atenciones-tecnicas')
export class AtencionTecnicaController {
  constructor(private readonly service: AtencionTecnicaService) {}
  @Get() @RequirePermission('atenciones.tecnicas.consultar') listar() {
    return this.service.listar();
  }
  @Post(':id/usos-componentes')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.incidencias.atender')
  uso(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() b: RegistrarUsoComponenteDto,
  ) {
    return this.service.registrarUso(r.currentUser.cuentaId, id, b);
  }
  @Get(':id') @RequirePermission('atenciones.tecnicas.consultar') obtener(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.service.obtener(id);
  }
  @Post() @UseGuards(CsrfGuard) @RequirePermission('soporte.incidencias.atender') crear(
    @Req() r: AuthenticatedRequest,
    @Body() b: CrearAtencionTecnicaDto,
  ) {
    return this.service.crear(r.currentUser.cuentaId, r.currentUser.persona.personaId, b);
  }
  @Put(':id/mantenimiento')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.incidencias.atender')
  mantenimiento(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() b: GuardarMantenimientoDto,
  ) {
    return this.service.guardarMantenimiento(r.currentUser.cuentaId, id, b);
  }
  @Put(':id/evaluacion-tecnica')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.incidencias.atender')
  evaluacion(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() b: GuardarEvaluacionDto,
  ) {
    return this.service.guardarEvaluacion(r.currentUser.cuentaId, id, b);
  }
  @Post(':id/confirmacion-mantenimiento')
  @UseGuards(CsrfGuard)
  @RequirePermission('mantenimiento.confirmar')
  confirmarM(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() b: VersionCommandDto,
  ) {
    return this.service.confirmar(
      r.currentUser.cuentaId,
      r.currentUser.persona.personaId,
      id,
      b.version,
      'MANTENIMIENTO',
    );
  }
  @Post(':id/confirmacion-evaluacion')
  @UseGuards(CsrfGuard)
  @RequirePermission('evaluaciones.tecnicas.confirmar')
  confirmarE(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() b: VersionCommandDto,
  ) {
    return this.service.confirmar(
      r.currentUser.cuentaId,
      r.currentUser.persona.personaId,
      id,
      b.version,
      'EVALUACION',
    );
  }
}
