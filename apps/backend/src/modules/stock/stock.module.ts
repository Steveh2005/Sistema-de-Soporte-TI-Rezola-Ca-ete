import { Module } from '@nestjs/common';
import { SeguridadModule } from '../seguridad/seguridad.module';
import { ComponentesService } from './application/componentes.service';
import { ComponentesController } from './presentation/componentes.controller';
import { StockOperativoService } from './application/stock-operativo.service';
import { StockOperativoController } from './presentation/stock-operativo.controller';

@Module({
  imports: [SeguridadModule],
  controllers: [ComponentesController, StockOperativoController],
  providers: [ComponentesService, StockOperativoService],
})
export class StockModule {}
