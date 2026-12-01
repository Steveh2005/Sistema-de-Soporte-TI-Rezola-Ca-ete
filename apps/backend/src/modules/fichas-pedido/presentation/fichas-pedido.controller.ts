/* eslint-disable @typescript-eslint/no-explicit-any -- Multer expone el archivo como valor no genérico en este controlador. */
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import type { AuthenticatedRequest } from '../../seguridad/presentation/security-context';
import { FichasPedidoService } from '../application/fichas-pedido.service';
import { FichasPedidoExceptionFilter } from './fichas-pedido-exception.filter';
import { FirmaSimuladaFichaPedidoDto } from './fichas-pedido.dtos';
import {
  ActualizarFichaPedidoMultipartDto,
  FichaPedidoMultipartDto,
  FichasPedidoQueryDto,
  DecisionRevisionFichaPedidoDto,
} from './fichas-pedido.dtos';

@ApiTags('fichas-pedido')
@ApiCookieAuth()
@UseFilters(FichasPedidoExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@Controller('fichas-pedido')
export class FichasPedidoController {
  constructor(private readonly fichas: FichasPedidoService) {}
  @Get() @RequirePermission('soporte.fichas.pedido.consultar') listar(
    @Query() q: FichasPedidoQueryDto,
  ) {
    return this.fichas.listar(q);
  }
  @Get(':fichaPedidoId') @RequirePermission('soporte.fichas.pedido.consultar') detalle(
    @Param('fichaPedidoId', ParseIntPipe) id: number,
  ) {
    return this.fichas.detalle(id);
  }
  @Get(':fichaPedidoId/historial') @RequirePermission('soporte.fichas.pedido.consultar') historial(
    @Param('fichaPedidoId', ParseIntPipe) id: number,
  ) {
    return this.fichas.historial(id);
  }
  @Get(':fichaPedidoId/revisiones')
  @RequirePermission('soporte.fichas.pedido.consultar')
  revisiones(@Param('fichaPedidoId', ParseIntPipe) id: number) {
    return this.fichas.listarRevisiones(id);
  }
  @Get(':fichaPedidoId/archivo')
  @RequirePermission('soporte.fichas.pedido.consultar')
  async archivo(
    @Param('fichaPedidoId', ParseIntPipe) id: number,
    @Res({ passthrough: true }) response: Response,
  ) {
    const a = await this.fichas.archivo(id);
    response.setHeader('Content-Type', a.mime);
    response.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(a.nombre)}`,
    );
    return new StreamableFile(a.stream);
  }
  @Post()
  @UseGuards(CsrfGuard)
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @RequirePermission('soporte.fichas.pedido.crear')
  crear(
    @Req() req: AuthenticatedRequest,
    @Body() body: FichaPedidoMultipartDto,
    @UploadedFile() file: any,
  ) {
    return this.fichas.crear(req.currentUser.cuentaId, body, file);
  }
  @Patch(':fichaPedidoId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @RequirePermission('soporte.fichas.pedido.actualizar')
  actualizar(
    @Req() req: AuthenticatedRequest,
    @Param('fichaPedidoId', ParseIntPipe) id: number,
    @Body() body: ActualizarFichaPedidoMultipartDto,
    @UploadedFile() file: any,
  ) {
    return this.fichas.actualizar(req.currentUser.cuentaId, id, body.version, body, file);
  }
  @Post(':fichaPedidoId/revision')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.fichas.pedido.aprobar.global')
  revisar(
    @Req() req: AuthenticatedRequest,
    @Param('fichaPedidoId', ParseIntPipe) id: number,
    @Body() body: DecisionRevisionFichaPedidoDto,
  ) {
    return this.fichas.registrarRevision(
      req.currentUser.cuentaId,
      id,
      body.decision,
      body.observaciones,
    );
  }
  @Post(':fichaPedidoId/aprobacion-firma-simulada')
  @UseGuards(CsrfGuard)
  @RequirePermission('soporte.fichas.pedido.aprobar.global')
  aprobarYPrepararFirmaSimulada(
    @Req() req: AuthenticatedRequest,
    @Param('fichaPedidoId', ParseIntPipe) id: number,
    @Body() body: FirmaSimuladaFichaPedidoDto,
  ) {
    return this.fichas.aprobarYPrepararFirmaSimulada(
      req.currentUser.cuentaId,
      id,
      body.firmaDataUrl,
      body.firmaX,
      body.firmaY,
    );
  }
}
