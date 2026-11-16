import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import type { AuthenticatedRequest } from '../../seguridad/presentation/security-context';
import { AtencionFichaPedidoService } from '../application/atencion-ficha-pedido.service';
import { FichasPedidoExceptionFilter } from './fichas-pedido-exception.filter';
class IntervencionDto {
  @IsOptional() @IsString() @MaxLength(4000) diagnostico?: string;
  @IsString() @MaxLength(4000) accionesRealizadas!: string;
  @IsOptional() @IsString() @MaxLength(4000) solucionAplicada?: string;
  @IsOptional() @IsString() @MaxLength(1000) observaciones?: string;
}
class ParticipanteDto {
  @Type(() => Number) @IsInt() @Min(1) cuentaUsuarioId!: number;
}
class RetomarDto {
  @IsString() @MaxLength(1000) motivo!: string;
}
class CierreSimpleDto {
  @IsOptional() @IsString() @MaxLength(4000) diagnostico?: string;
  @IsOptional() @IsString() @MaxLength(4000) accionesRealizadas?: string;
  @IsOptional() @IsString() @MaxLength(4000) solucionAplicada?: string;
}
@UseFilters(FichasPedidoExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@Controller('fichas-pedido/:fichaPedidoId/atencion')
export class AtencionFichaPedidoController {
  constructor(private readonly service: AtencionFichaPedidoService) {}
  @Get('intervenciones')
  @RequirePermission('soporte.fichas.pedido.consultar')
  listarIntervenciones(@Param('fichaPedidoId', ParseIntPipe) id: number) {
    return this.service.listarIntervenciones(id);
  }
  @UseGuards(CsrfGuard)
  @Post('inicio') @RequirePermission('soporte.fichas.pedido.atender') iniciar(
    @Req() r: AuthenticatedRequest,
    @Param('fichaPedidoId', ParseIntPipe) id: number,
  ) {
    return this.service.iniciar(r.currentUser.cuentaId, id);
  }
  @UseGuards(CsrfGuard)
  @Post('intervenciones') @RequirePermission('soporte.fichas.pedido.atender') intervenir(
    @Req() r: AuthenticatedRequest,
    @Param('fichaPedidoId', ParseIntPipe) id: number,
    @Body() b: IntervencionDto,
  ) {
    return this.service.intervenir(r.currentUser.cuentaId, id, b);
  }
  @Post('participantes')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('soporte.fichas.pedido.atender')
  participante(
    @Req() r: AuthenticatedRequest,
    @Param('fichaPedidoId', ParseIntPipe) id: number,
    @Body() b: ParticipanteDto,
  ) {
    return this.service.participante(r.currentUser.cuentaId, id, b.cuentaUsuarioId);
  }
  @UseGuards(CsrfGuard)
  @Post('cierre-simple')
  @RequirePermission('soporte.fichas.pedido.atender')
  cerrarSimple(
    @Req() r: AuthenticatedRequest,
    @Param('fichaPedidoId', ParseIntPipe) id: number,
    @Body() b: CierreSimpleDto,
  ) {
    const intervencion =
      b.diagnostico !== undefined || b.accionesRealizadas !== undefined || b.solucionAplicada !== undefined
        ? b
        : undefined;
    return this.service.cerrarSimple(r.currentUser.cuentaId, id, intervencion);
  }
  @UseGuards(CsrfGuard)
  @Post('confirmacion') @RequirePermission('soporte.fichas.pedido.atender') confirmar(
    @Req() r: AuthenticatedRequest,
    @Param('fichaPedidoId', ParseIntPipe) id: number,
  ) {
    return this.service.confirmar(r.currentUser.cuentaId, id);
  }
  @Post('retoma')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('soporte.fichas.pedido.atender')
  retomar(
    @Req() r: AuthenticatedRequest,
    @Param('fichaPedidoId', ParseIntPipe) id: number,
    @Body() b: RetomarDto,
  ) {
    return this.service.retomar(r.currentUser.cuentaId, id, b.motivo);
  }
}
