import { Module } from '@nestjs/common';
import { PrioridadModule } from '../prioridad/prioridad.module';
import { ClasificacionIncidenciaService } from './application/clasificacion-incidencia.service';
import { IncidenciaService } from './application/incidencia.service';
import { SolicitudService } from './application/solicitud.service';
import { ClasificacionIncidenciaRepository } from './infrastructure/persistence/clasificacion-incidencia.repository';
import { IncidenciaRepository } from './infrastructure/persistence/incidencia.repository';
import { SolicitudRepository } from './infrastructure/persistence/solicitud.repository';

@Module({
  imports: [PrioridadModule],
  providers: [
    ClasificacionIncidenciaService,
    ClasificacionIncidenciaRepository,
    IncidenciaService,
    IncidenciaRepository,
    SolicitudService,
    SolicitudRepository,
  ],
  exports: [ClasificacionIncidenciaService, IncidenciaService, SolicitudService],
})
export class SoporteModule {}
