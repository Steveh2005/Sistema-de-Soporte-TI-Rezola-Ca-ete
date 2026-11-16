import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import type { AuthenticatedRequest } from '../../seguridad/presentation/security-context';
import { Req } from '@nestjs/common';
import { RedService } from '../application/red.service';
import {
  ActualizarRedDto,
  CrearRegistroInventarioSimpleDto,
  CrearAsignacionDto,
  CrearDireccionDto,
  CrearInterfazDto,
  CrearPoolDto,
  CrearSubredDto,
  CrearVlanDto,
  FinalizarAsignacionRedDto,
} from './red.dtos';
import { RedExceptionFilter } from './red-exception.filter';
@UseFilters(RedExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@Controller('red')
export class RedController {
  constructor(private readonly s: RedService) {}
  @Get('inventario-simple') @RequirePermission('red.interfaces.consultar') inventarioSimple() {
    return this.s.inventarioSimple();
  }
  @Get('inventario-simple/catalogos')
  @RequirePermission('red.interfaces.configurar')
  catalogosInventarioSimple() {
    return this.s.catalogosInventarioSimple();
  }
  @Post('inventario-simple')
  @UseGuards(CsrfGuard)
  @RequirePermission('red.interfaces.configurar')
  registrarInventarioSimple(
    @Req() r: AuthenticatedRequest,
    @Body() b: CrearRegistroInventarioSimpleDto,
  ) {
    return this.s.registrarInventarioSimple(r.currentUser.cuentaId, b);
  }
  @Get('vlans') @RequirePermission('red.consultar') vlans() {
    return this.s.listar('vlans');
  }
  @Post('vlans') @UseGuards(CsrfGuard) @RequirePermission('red.configurar') vlan(
    @Req() r: AuthenticatedRequest,
    @Body() b: CrearVlanDto,
  ) {
    return this.s.crearVlan(r.currentUser.cuentaId, b);
  }
  @Get('subredes') @RequirePermission('red.consultar') subredes() {
    return this.s.listar('subredes');
  }
  @Post('subredes') @UseGuards(CsrfGuard) @RequirePermission('red.configurar') subred(
    @Req() r: AuthenticatedRequest,
    @Body() b: CrearSubredDto,
  ) {
    return this.s.crearSubred(r.currentUser.cuentaId, b);
  }
  @Get('pools') @RequirePermission('red.consultar') pools() {
    return this.s.listar('pools');
  }
  @Post('pools') @UseGuards(CsrfGuard) @RequirePermission('red.configurar') pool(
    @Req() r: AuthenticatedRequest,
    @Body() b: CrearPoolDto,
  ) {
    return this.s.crearPool(r.currentUser.cuentaId, b);
  }
  @Get('direcciones') @RequirePermission('red.consultar') direcciones() {
    return this.s.listar('direcciones');
  }
  @Post('direcciones') @UseGuards(CsrfGuard) @RequirePermission('red.configurar') direccion(
    @Req() r: AuthenticatedRequest,
    @Body() b: CrearDireccionDto,
  ) {
    return this.s.crearDireccion(r.currentUser.cuentaId, b);
  }
  @Get('interfaces') @RequirePermission('red.interfaces.consultar') interfaces() {
    return this.s.listar('interfaces');
  }
  @Post('interfaces')
  @UseGuards(CsrfGuard)
  @RequirePermission('red.interfaces.configurar')
  interfaz(@Req() r: AuthenticatedRequest, @Body() b: CrearInterfazDto) {
    return this.s.crearInterfaz(r.currentUser.cuentaId, b);
  }
  @Get('interfaces/coincidencias-mac') @RequirePermission('red.interfaces.consultar') mac(
    @Query('mac') mac: string,
  ) {
    return this.s.coincidenciasMac(mac);
  }
  @Get(':recurso/:id/historial') @RequirePermission('red.consultar') historial(
    @Param('recurso') recurso: string,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.s.historial(recurso, id);
  }
  @Patch(':recurso/:id') @UseGuards(CsrfGuard) @RequirePermission('red.configurar') actualizar(
    @Req() r: AuthenticatedRequest,
    @Param('recurso') recurso: string,
    @Param('id', ParseIntPipe) id: number,
    @Body() b: ActualizarRedDto,
  ) {
    return this.s.actualizar(r.currentUser.cuentaId, recurso, id, b);
  }
  @Get('asignaciones') @RequirePermission('red.interfaces.consultar') asignaciones(
    @Query('interfazRedBienId') id?: string,
  ) {
    return this.s.asignaciones(id ? Number(id) : undefined);
  }
  @Post('asignaciones')
  @UseGuards(CsrfGuard)
  @RequirePermission('red.interfaces.configurar')
  asignar(@Req() r: AuthenticatedRequest, @Body() b: CrearAsignacionDto) {
    return this.s.crearAsignacion(r.currentUser.cuentaId, b);
  }
  @Post('asignaciones/:asignacionId/finalizacion')
  @UseGuards(CsrfGuard)
  @RequirePermission('red.interfaces.configurar')
  finalizar(
    @Req() r: AuthenticatedRequest,
    @Param('asignacionId', ParseIntPipe) id: number,
    @Body() b: FinalizarAsignacionRedDto,
  ) {
    return this.s.finalizarAsignacion(r.currentUser.cuentaId, id, b);
  }
}
