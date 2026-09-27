import { Module } from '@nestjs/common';
import { PrioridadModule } from '../prioridad/prioridad.module';
import { ClasificacionIncidenciaService } from './application/clasificacion-incidencia.service';
import { IncidenciaService } from './application/incidencia.service';
import { ClasificacionIncidenciaRepository } from './infrastructure/persistence/clasificacion-incidencia.repository';
import { IncidenciaRepository } from './infrastructure/persistence/incidencia.repository';

@Module({
  imports: [PrioridadModule],
  providers: [
    ClasificacionIncidenciaService,
    ClasificacionIncidenciaRepository,
    IncidenciaService,
    IncidenciaRepository,
  ],
  exports: [ClasificacionIncidenciaService, IncidenciaService],
})
export class SoporteModule {}
