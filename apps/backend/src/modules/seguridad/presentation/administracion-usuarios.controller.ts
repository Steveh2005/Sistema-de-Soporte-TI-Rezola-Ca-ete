import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { AdministracionUsuariosService } from '../application/administracion-usuarios.service';
import { CsrfGuard } from './csrf.guard';
import { SessionAuthGuard } from './session-auth.guard';
import { PermissionGuard } from './permission.guard';
import { RequirePermission } from './require-permission.decorator';
import type { AuthenticatedRequest } from './security-context';
import {
  ActualizarRolesCuentaDto,
  CambiarEstadoCuentaDto,
  CrearCuentaDto,
  CrearUsuarioConPersonaDto,
} from './administracion-usuarios.dtos';

@ApiTags('administracion')
@ApiCookieAuth()
@UseGuards(SessionAuthGuard, PermissionGuard)
@Controller('cuentas')
export class AdministracionUsuariosController {
  constructor(private readonly service: AdministracionUsuariosService) {}
  @Get() @RequirePermission('seguridad.usuarios.administrar') listar(
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '25',
    @Query('search') search?: string,
  ) {
    return this.service.listar(Number(page), Number(pageSize), search);
  }
  @Get('personas-disponibles')
  @RequirePermission('seguridad.usuarios.administrar')
  personasDisponibles(
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '25',
    @Query('search') search?: string,
  ) {
    return this.service.personasDisponibles(Number(page), Number(pageSize), search);
  }
  @Get('roles') @RequirePermission('seguridad.usuarios.administrar') roles() {
    return this.service.roles();
  }
  @Get(':cuentaId') @RequirePermission('seguridad.usuarios.administrar') detalle(
    @Param('cuentaId', ParseIntPipe) id: number,
  ) {
    return this.service.detalle(id);
  }
  @Get(':cuentaId/historial') @RequirePermission('seguridad.usuarios.administrar') historial(
    @Param('cuentaId', ParseIntPipe) id: number,
  ) {
    return this.service.historial(id);
  }
  @Post() @UseGuards(CsrfGuard) @RequirePermission('seguridad.usuarios.administrar') crear(
    @Req() req: AuthenticatedRequest,
    @Body() body: CrearCuentaDto,
  ) {
    return this.service.crear(
      req.currentUser.cuentaId,
      body.personaId,
      body.nombreUsuario,
      body.rolIds,
    );
  }
  @Post('con-persona')
  @UseGuards(CsrfGuard)
  @RequirePermission('seguridad.usuarios.administrar')
  crearConPersona(@Req() req: AuthenticatedRequest, @Body() body: CrearUsuarioConPersonaDto) {
    return this.service.crearConPersona(req.currentUser.cuentaId, body);
  }
  @Post(':cuentaId/roles')
  @UseGuards(CsrfGuard)
  @RequirePermission('seguridad.usuarios.administrar')
  actualizarRoles(
    @Req() req: AuthenticatedRequest,
    @Param('cuentaId', ParseIntPipe) id: number,
    @Body() body: ActualizarRolesCuentaDto,
  ) {
    return this.service.actualizarRoles(
      req.currentUser.cuentaId,
      id,
      body.version,
      body.rolIds,
      body.motivo,
    );
  }
  @Post(':cuentaId/desactivacion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(CsrfGuard)
  @RequirePermission('seguridad.usuarios.administrar')
  async desactivar(
    @Req() req: AuthenticatedRequest,
    @Param('cuentaId', ParseIntPipe) id: number,
    @Body() body: CambiarEstadoCuentaDto,
  ) {
    await this.service.desactivar(req.currentUser.cuentaId, id, body.version, body.motivo);
  }
  @Post(':cuentaId/activacion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(CsrfGuard)
  @RequirePermission('seguridad.usuarios.administrar')
  async activar(
    @Req() req: AuthenticatedRequest,
    @Param('cuentaId', ParseIntPipe) id: number,
    @Body() body: CambiarEstadoCuentaDto,
  ) {
    await this.service.activar(req.currentUser.cuentaId, id, body.version);
  }
  @Post(':cuentaId/reset-password')
  @UseGuards(CsrfGuard)
  @RequirePermission('seguridad.usuarios.administrar')
  resetear(@Req() req: AuthenticatedRequest, @Param('cuentaId', ParseIntPipe) id: number) {
    return this.service.resetear(req.currentUser.cuentaId, id);
  }
}
