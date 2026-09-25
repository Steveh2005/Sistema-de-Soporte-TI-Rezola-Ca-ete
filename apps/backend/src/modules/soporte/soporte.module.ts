import { Module } from '@nestjs/common';
import { ClasificacionIncidenciaService } from './application/clasificacion-incidencia.service';
import { ClasificacionIncidenciaRepository } from './infrastructure/persistence/clasificacion-incidencia.repository';

@Module({
  providers: [ClasificacionIncidenciaService, ClasificacionIncidenciaRepository],
  exports: [ClasificacionIncidenciaService],
})
export class SoporteModule {}
