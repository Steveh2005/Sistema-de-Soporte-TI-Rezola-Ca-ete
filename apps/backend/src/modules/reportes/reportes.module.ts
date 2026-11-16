import { Module } from '@nestjs/common';
import { SeguridadModule } from '../seguridad/seguridad.module';
import { ReportesService } from './application/reportes.service';
import { ReportesController } from './presentation/reportes.controller';
@Module({
  imports: [SeguridadModule],
  providers: [ReportesService],
  controllers: [ReportesController],
})
export class ReportesModule {}
