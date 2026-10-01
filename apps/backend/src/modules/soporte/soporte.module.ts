import { Module } from '@nestjs/common';
import { PrioridadModule } from '../prioridad/prioridad.module';
import { SeguridadModule } from '../seguridad/seguridad.module';
import { ClasificacionIncidenciaService } from './application/clasificacion-incidencia.service';
import { IncidenciaService } from './application/incidencia.service';
import { SolicitudService } from './application/solicitud.service';
import { ClasificacionIncidenciaRepository } from './infrastructure/persistence/clasificacion-incidencia.repository';
import { IncidenciaRepository } from './infrastructure/persistence/incidencia.repository';
import { SolicitudRepository } from './infrastructure/persistence/solicitud.repository';
import {
  ClasificacionesIncidenciaController,
  IncidenciasController,
  SolicitudesSoporteController,
} from './presentation/soporte.controller';

@Module({
  imports: [PrioridadModule, SeguridadModule],
  controllers: [
    SolicitudesSoporteController,
    IncidenciasController,
    ClasificacionesIncidenciaController,
  ],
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
