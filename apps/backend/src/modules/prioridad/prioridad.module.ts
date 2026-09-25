import { Module } from '@nestjs/common';
import { PoliticaPrioridadService } from './application/politica-prioridad.service';
import { PoliticaPrioridadRepository } from './infrastructure/persistence/politica-prioridad.repository';

@Module({
  providers: [PoliticaPrioridadService, PoliticaPrioridadRepository],
  exports: [PoliticaPrioridadService],
})
export class PrioridadModule {}
