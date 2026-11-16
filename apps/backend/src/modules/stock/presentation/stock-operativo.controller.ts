import { Body, Controller, Get, Post, Query, Req, UseFilters, UseGuards } from '@nestjs/common';
import { CsrfGuard } from '../../seguridad/presentation/csrf.guard';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import type { AuthenticatedRequest } from '../../seguridad/presentation/security-context';
import { StockOperativoService } from '../application/stock-operativo.service';
import { StockExceptionFilter } from './stock-exception.filter';
import { CrearUnidadComponenteDto, RegistrarMovimientoComponenteDto } from './stock-operativo.dtos';
@UseFilters(StockExceptionFilter)
@UseGuards(SessionAuthGuard, PermissionGuard)
@Controller('stock')
export class StockOperativoController {
  constructor(private readonly s: StockOperativoService) {}
  @Get('saldos') @RequirePermission('stock.saldos.consultar') saldo(
    @Query('componenteId') c: string,
    @Query('ubicacionId') u: string,
  ) {
    return this.s.saldo(Number(c), Number(u));
  }
  @Get('movimientos') @RequirePermission('stock.movimientos.consultar') movimientos(
    @Query('componenteId') c?: string,
  ) {
    return this.s.movimientos(c ? Number(c) : undefined);
  }
  @Get('unidades') @RequirePermission('stock.movimientos.consultar') unidades(
    @Query('componenteId') c: string,
  ) {
    return this.s.unidades(Number(c));
  }
  @Post('unidades') @UseGuards(CsrfGuard) @RequirePermission('stock.unidades.registrar') unidad(
    @Body() b: CrearUnidadComponenteDto,
  ) {
    return this.s.crearUnidad(b);
  }
  @Post('movimientos')
  @UseGuards(CsrfGuard)
  @RequirePermission('stock.movimientos.registrar')
  movimiento(@Req() r: AuthenticatedRequest, @Body() b: RegistrarMovimientoComponenteDto) {
    return this.s.registrar(r.currentUser.cuentaId, b);
  }
}
