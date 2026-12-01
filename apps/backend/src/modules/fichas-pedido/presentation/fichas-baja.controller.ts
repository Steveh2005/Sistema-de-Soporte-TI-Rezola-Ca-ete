/* eslint-disable @typescript-eslint/no-explicit-any -- Response de Express se sustituirá por el tipo HTTP al consolidar el controlador. */
import {
  Body,
  Controller,
  Get,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  Res,
  StreamableFile,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import type { AuthenticatedRequest } from '../../seguridad/presentation/security-context';
import { FichasBajaService } from '../application/fichas-baja.service';
import { FichasPedidoExceptionFilter } from './fichas-pedido-exception.filter';
import { ActualizarFichaBajaDto, FichaBajaDto } from './fichas-baja.dtos';
@UseFilters(FichasPedidoExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@Controller()
export class FichasBajaController {
  constructor(private s: FichasBajaService) {}
  @Get('fichas-baja') @RequirePermission('soporte.fichas.baja.consultar') listarTodas() {
    return this.s.listarTodas();
  }
  @Post('fichas-pedido/:fp/requisito-ficha-baja')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.fichas.pedido.definir.requisito.fb')
  requisito(
    @Req() r: AuthenticatedRequest,
    @Param('fp', ParseIntPipe) id: number,
    @Body('requiereFichaBaja', ParseBoolPipe) v: boolean,
  ) {
    return this.s.requisito(r.currentUser.cuentaId, id, v);
  }
  @Get('fichas-pedido/:fp/fichas-baja') @RequirePermission('soporte.fichas.baja.consultar') listar(
    @Param('fp', ParseIntPipe) id: number,
  ) {
    return this.s.listar(id);
  }
  @Post('fichas-pedido/:fp/fichas-baja')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.fichas.baja.crear')
  crear(
    @Req() r: AuthenticatedRequest,
    @Param('fp', ParseIntPipe) id: number,
    @Body() b: FichaBajaDto,
  ) {
    return this.s.crear(r.currentUser.cuentaId, id, b);
  }
  @Get('fichas-baja/pendientes-firma-especialista')
  @RequirePermission('soporte.fichas.baja.firmar.especialista')
  pendientesFirmaEspecialista() {
    return this.s.pendientesFirmaEspecialista();
  }
  @Get('fichas-baja/:id') @RequirePermission('soporte.fichas.baja.consultar') detalle(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.s.detalle(id);
  }
  @Patch('fichas-baja/:id')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.fichas.baja.actualizar')
  actualizar(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() b: ActualizarFichaBajaDto,
  ) {
    return this.s.actualizar(r.currentUser.cuentaId, id, b.version, b);
  }
  @Post('fichas-baja/:id/pdf-provisional')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.fichas.baja.generar.pdf')
  pdf(@Req() r: AuthenticatedRequest, @Param('id', ParseIntPipe) id: number) {
    return this.s.pdfGenerar(r.currentUser.cuentaId, id);
  }
  @Post('fichas-baja/:id/firma-especialista-simulada')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.fichas.baja.firmar.especialista')
  firmaEspecialista(@Req() r: AuthenticatedRequest, @Param('id', ParseIntPipe) id: number, @Body() body: { firmaDataUrl?: string; firmaX?: number; firmaY?: number }) {
    return this.s.firmarSimulado(r.currentUser.cuentaId, id, 'ESPECIALISTA', body?.firmaDataUrl, body?.firmaX, body?.firmaY);
  }
  @Post('fichas-baja/:id/firma-jefe-uei-simulada')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.fichas.baja.firmar.jefe.uei')
  firmaJefeUei(@Req() r: AuthenticatedRequest, @Param('id', ParseIntPipe) id: number, @Body() body: { firmaDataUrl?: string; firmaX?: number; firmaY?: number }) {
    return this.s.firmarSimulado(r.currentUser.cuentaId, id, 'JEFE_UEI', body?.firmaDataUrl, body?.firmaX, body?.firmaY);
  }
  @Get('fichas-baja/:id/versiones') @RequirePermission('soporte.fichas.baja.consultar') versiones(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.s.versiones(id);
  }
  @Get('fichas-baja/:id/versiones/:v/archivo')
  @RequirePermission('soporte.fichas.baja.consultar')
  async archivo(
    @Param('id', ParseIntPipe) id: number,
    @Param('v', ParseIntPipe) v: number,
    @Res({ passthrough: true }) res: any,
  ) {
    res.setHeader('Content-Type', 'application/pdf');
    return new StreamableFile(await this.s.archivo(id, v));
  }
}
