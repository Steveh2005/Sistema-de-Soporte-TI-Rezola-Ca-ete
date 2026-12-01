import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PermissionGuard } from '../../seguridad/presentation/permission.guard';
import { RequirePermission } from '../../seguridad/presentation/require-permission.decorator';
import { SessionAuthGuard } from '../../seguridad/presentation/session-auth.guard';
import { ReportesService } from '../application/reportes.service';
@UseGuards(SessionAuthGuard, PermissionGuard)
@Controller('reportes')
export class ReportesController {
  constructor(private readonly service: ReportesService) {}
  @Get('dashboard') @RequirePermission('reportes.dashboard.consultar') dashboard(
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.service.dashboard({ from, to });
  }
}
