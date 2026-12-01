import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { HorariosService } from '../application/horarios.service';
import { AgregarPersonaHorarioDto, ActualizarTurnoHorarioDto } from './horarios.dtos';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import type { AuthenticatedRequest } from '../../seguridad/presentation/security-context';

@ApiTags('horarios')
@ApiCookieAuth()
@UseGuards(SessionAuthGuard, PermissionGuard)
@Controller('horarios')
export class HorariosController {
  constructor(private readonly service: HorariosService) {}
  @Get() @RequirePermission('horarios.consultar') consultar(
    @Query('mes') mes: string,
    @Query('regimen') regimen?: string,
    @Query('unidadOrganizacionalId') unidad?: string,
  ) {
    return this.service.consultar(mes, regimen, unidad ? Number(unidad) : undefined);
  }
  @Get('personas-disponibles') @RequirePermission('horarios.consultar') personasDisponibles() {
    return this.service.personasDisponibles();
  }
  @Post('personas') @UseGuards(CsrfGuard) @RequirePermission('horarios.editar') agregar(
    @Query('mes') mes: string,
    @Body() body: AgregarPersonaHorarioDto,
  ) {
    return this.service.agregarPersona(mes, body);
  }
  @Post('preparar-mes') @UseGuards(CsrfGuard) @RequirePermission('horarios.editar') preparar(
    @Query('mes') mes: string,
  ) {
    return this.service.prepararMes(mes);
  }
  @Delete('personas/:id')
  @UseGuards(CsrfGuard)
  @RequirePermission('horarios.editar')
  eliminarPersona(@Param('id', ParseIntPipe) id: number) {
    return this.service.eliminarPersona(id);
  }
  @Put('personas/:id/turno') @UseGuards(CsrfGuard) @RequirePermission('horarios.editar') turno(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ActualizarTurnoHorarioDto,
  ) {
    return this.service.actualizarTurno(id, body, req.currentUser.cuentaId);
  }
  @Delete('personas/:id/turno')
  @UseGuards(CsrfGuard)
  @RequirePermission('horarios.editar')
  eliminarTurno(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Query('fecha') fecha: string,
  ) {
    return this.service.eliminarTurno(id, fecha, req.currentUser.cuentaId);
  }
}
