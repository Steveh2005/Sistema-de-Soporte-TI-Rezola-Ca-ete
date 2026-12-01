import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Req,
  Res,
  StreamableFile,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import type { AuthenticatedRequest } from '../../seguridad/presentation/security-context';
import { ActasEntregaService } from '../application/actas-entrega.service';
class ItemDto {
  @IsString() @MaxLength(100) codigoPatrimonial!: string;
}
class CrearActaDto {
  @Type(() => Number) @IsInt() @Min(1) unidadDestinoId!: number;
  @Type(() => Number) @IsInt() @Min(1) ubicacionDestinoId!: number;
  @Type(() => Number) @IsInt() @Min(1) receptorPersonaId!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) entregadorPersonaId?: number;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ItemDto)
  items!: ItemDto[];
}
@UseGuards(SessionAuthGuard, PermissionGuard)
@Controller('actas-entrega')
export class ActasEntregaController {
  constructor(private readonly s: ActasEntregaService) {}
  @Get() @RequirePermission('actas.entrega.consultar') listar() {
    return this.s.listar();
  }
  @Post() @UseGuards(CsrfGuard) @RequirePermission('actas.entrega.crear') crear(
    @Req() r: AuthenticatedRequest,
    @Body() b: CrearActaDto,
  ) {
    return this.s.crear(r.currentUser.cuentaId, b);
  }
  @Get('entregadores-disponibles')
  @RequirePermission('actas.entrega.crear')
  entregadoresDisponibles() {
    return this.s.entregadoresDisponibles();
  }
  @Post('opciones-prueba/receptor')
  @UseGuards(CsrfGuard)
  @RequirePermission('actas.entrega.crear')
  receptorPrueba(@Body() body: { unidadDestinoId: number }) {
    if (process.env.NODE_ENV === 'production')
      throw new ForbiddenException('No disponible en producción.');
    return this.s.crearResponsablePrueba(Number(body.unidadDestinoId));
  }
  @Post(':id/preparacion-firma')
  @UseGuards(CsrfGuard)
  @RequirePermission('actas.entrega.preparar')
  preparar(@Param('id', ParseIntPipe) id: number) {
    return this.s.preparar(id);
  }
  @Get('pendientes-firma/entregador')
  @RequirePermission('actas.entrega.firmar.entregador')
  pendientesEntrega(@Req() r: AuthenticatedRequest) {
    return this.s.pendientesEntrega(r.currentUser.cuentaId);
  }
  @Get('pendientes-firma/receptor')
  @RequirePermission('actas.entrega.firmar.receptor')
  pendientesRecepcion(@Req() r: AuthenticatedRequest) {
    return this.s.pendientesRecepcion(r.currentUser.cuentaId);
  }
  @Post(':id/firma-entregador-simulada')
  @UseGuards(CsrfGuard)
  @RequirePermission('actas.entrega.firmar.entregador')
  firmaEntregador(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { firmaDataUrl?: string },
  ) {
    return this.s.firmarSimulado(r.currentUser.cuentaId, id, 'ENTREGADOR', body?.firmaDataUrl);
  }
  @Post(':id/firma-receptor-simulada')
  @UseGuards(CsrfGuard)
  @RequirePermission('actas.entrega.firmar.receptor')
  firmaReceptor(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { firmaDataUrl?: string },
  ) {
    return this.s.firmarSimulado(r.currentUser.cuentaId, id, 'RECEPTOR', body?.firmaDataUrl);
  }
  @Get(':id/pdf-para-firma')
  async pdfParaFirma(
    @Req() r: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="acta-entrega-${id}-para-firma.pdf"`);
    return new StreamableFile(await this.s.pdfParaFirma(r.currentUser.cuentaId, id));
  }
  @Get(':id/pdf-provisional')
  @RequirePermission('actas.entrega.consultar')
  async pdf(@Param('id', ParseIntPipe) id: number, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="acta-entrega-${id}-borrador.pdf"`);
    return new StreamableFile(await this.s.pdfProvisional(id));
  }
}
