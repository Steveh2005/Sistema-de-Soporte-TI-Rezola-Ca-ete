import {
  Body,
  Controller,
  Get,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  Post,
  Patch,
  Req,
  Res,
  StreamableFile,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import type { AuthenticatedRequest } from '../../seguridad/presentation/security-context';
import { FichasSoporteService } from '../application/fichas-soporte.service';
import { FichasPedidoExceptionFilter } from './fichas-pedido-exception.filter';
import { ActualizarFichaSoporteDto, FichaSoporteDto } from './fichas-soporte.dtos';
@ApiTags('fichas-soporte-tecnico')
@ApiCookieAuth()
@UseFilters(FichasPedidoExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@Controller()
export class FichasSoporteController {
  constructor(private readonly service: FichasSoporteService) {}
  @Post('fichas-pedido/:fichaPedidoId/requisito-ficha-soporte')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.fichas.pedido.definir.requisito.fs')
  requisito(
    @Req() r: AuthenticatedRequest,
    @Param('fichaPedidoId', ParseIntPipe) fp: number,
    @Body('requiereFichaSoporte', ParseBoolPipe) requiere: boolean,
  ) {
    return this.service.definirRequisito(r.currentUser.cuentaId, fp, requiere);
  }
  @Get('fichas-pedido/:fichaPedidoId/fichas-soporte')
  @RequirePermission('soporte.fichas.soporte.consultar')
  listar(@Param('fichaPedidoId', ParseIntPipe) fp: number) {
    return this.service.listarPorFicha(fp);
  }
  @Post('fichas-pedido/:fichaPedidoId/fichas-soporte')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.fichas.soporte.crear')
  crear(
    @Req() r: AuthenticatedRequest,
    @Param('fichaPedidoId', ParseIntPipe) fp: number,
    @Body() b: FichaSoporteDto,
  ) {
    return this.service.crear(r.currentUser.cuentaId, fp, b);
  }
  @Get('fichas-soporte/:id') @RequirePermission('soporte.fichas.soporte.consultar') detalle(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.service.detalle(id);
  }
  @Patch('fichas-soporte/:id')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.fichas.soporte.actualizar')
  actualizar(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() b: ActualizarFichaSoporteDto,
  ) {
    return this.service.actualizar(r.currentUser.cuentaId, id, b.version, b);
  }
  @Post('fichas-soporte/:id/pdf-provisional')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.fichas.soporte.generar.pdf')
  generar(@Req() r: AuthenticatedRequest, @Param('id', ParseIntPipe) id: number) {
    return this.service.generarPdf(r.currentUser.cuentaId, id);
  }
  @Post('fichas-soporte/:id/firma-simulada')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.fichas.soporte.generar.pdf')
  firmaSimulada(@Req() r: AuthenticatedRequest, @Param('id', ParseIntPipe) id: number, @Body() body: { firmaDataUrl?: string; firmaX?: number; firmaY?: number }) {
    return this.service.firmarSimulado(r.currentUser.cuentaId, id, body?.firmaDataUrl, body?.firmaX, body?.firmaY);
  }
  @Get('fichas-soporte/:id/versiones')
  @RequirePermission('soporte.fichas.soporte.consultar')
  versiones(@Param('id', ParseIntPipe) id: number) {
    return this.service.versiones(id);
  }
  @Get('fichas-soporte/:id/versiones/:versionId/archivo')
  @RequirePermission('soporte.fichas.soporte.consultar')
  async archivo(
    @Param('id', ParseIntPipe) id: number,
    @Param('versionId', ParseIntPipe) version: number,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="ficha-soporte-${id}-borrador.pdf"`);
    return new StreamableFile(await this.service.archivo(id, version));
  }
}
