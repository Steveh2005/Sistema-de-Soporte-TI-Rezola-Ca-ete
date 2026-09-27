import { Module } from '@nestjs/common';
import { PoliticaPrioridadService } from './application/politica-prioridad.service';
import { ResolucionPrioridadService } from './application/resolucion-prioridad.service';
import { PoliticaPrioridadRepository } from './infrastructure/persistence/politica-prioridad.repository';

@Module({
  providers: [PoliticaPrioridadService, ResolucionPrioridadService, PoliticaPrioridadRepository],
  exports: [PoliticaPrioridadService, ResolucionPrioridadService],
})
export class PrioridadModule {}
