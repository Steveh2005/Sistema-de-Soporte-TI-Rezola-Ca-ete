import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import { SoftwareService } from '../application/software.service';
import {
  AsignarLicenciaDto,
  InstalarSoftwareDto,
  LiberarLicenciaDto,
  LicenciaDto,
  ProductoDto,
  VersionDto,
} from './software.dtos';
@UseGuards(SessionAuthGuard, PermissionGuard)
@Controller('software')
export class SoftwareController {
  constructor(private readonly s: SoftwareService) {}
  @Get('productos') @RequirePermission('software.consultar') productos() {
    return this.s.productos();
  }
  @Get('versiones') @RequirePermission('software.consultar') versiones(
    @Query('productoId') productoId?: string,
  ) {
    return this.s.versiones(productoId ? Number(productoId) : undefined);
  }
  @Get('licencias') @RequirePermission('software.consultar') licencias() {
    return this.s.licencias();
  }
  @Post('productos') @UseGuards(CsrfGuard) @RequirePermission('software.productos.crear') producto(
    @Body() b: ProductoDto,
  ) {
    return this.s.crearProducto(b);
  }
  @Post('versiones') @UseGuards(CsrfGuard) @RequirePermission('software.productos.crear') version(
    @Body() b: VersionDto,
  ) {
    return this.s.crearVersion(b);
  }
  @Post('licencias') @UseGuards(CsrfGuard) @RequirePermission('software.licencias.crear') licencia(
    @Body() b: LicenciaDto,
  ) {
    return this.s.crearLicencia(b);
  }
  @Post('licencias/:id/asignaciones')
  @UseGuards(CsrfGuard)
  @RequirePermission('software.licencias.asignar')
  asignar(@Param('id', ParseIntPipe) id: number, @Body() b: AsignarLicenciaDto) {
    return this.s.asignar(id, b);
  }
  @Post('asignaciones/:id/liberacion')
  @UseGuards(CsrfGuard)
  @RequirePermission('software.licencias.asignar')
  liberar(@Param('id', ParseIntPipe) id: number, @Body() b: LiberarLicenciaDto) {
    return this.s.liberar(id, b);
  }
  @Post('instalaciones')
  @UseGuards(CsrfGuard)
  @RequirePermission('software.instalaciones.registrar')
  instalar(@Body() b: InstalarSoftwareDto) {
    return this.s.instalar(b);
  }
}
