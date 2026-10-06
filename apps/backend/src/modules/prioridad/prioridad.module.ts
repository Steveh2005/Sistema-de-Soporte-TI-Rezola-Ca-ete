import { Module } from '@nestjs/common';
import { SeguridadModule } from '../seguridad/seguridad.module';
import { PoliticaPrioridadService } from './application/politica-prioridad.service';
import { ResolucionPrioridadService } from './application/resolucion-prioridad.service';
import { PoliticaPrioridadRepository } from './infrastructure/persistence/politica-prioridad.repository';
import { PoliticasPrioridadController } from './presentation/prioridad.controller';

@Module({
  imports: [SeguridadModule],
  controllers: [PoliticasPrioridadController],
  providers: [PoliticaPrioridadService, ResolucionPrioridadService, PoliticaPrioridadRepository],
  exports: [PoliticaPrioridadService, ResolucionPrioridadService],
})
export class PrioridadModule {}
