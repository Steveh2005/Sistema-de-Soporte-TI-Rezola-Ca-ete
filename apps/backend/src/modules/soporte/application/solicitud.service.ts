import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { IncidenciaService, type CrearIncidenciaConCodigoAsignado } from './incidencia.service';
import { textoRequerido } from '../domain/soporte.values';
import {
  SolicitudRepository,
  type SolicitudNuevaFila,
} from '../infrastructure/persistence/solicitud.repository';

export type RegistrarSolicitud = {
  referenciasExternas?: string | null;
  asunto: string;
  descripcion: string;
  unidadSolicitanteId: number;
  personaSolicitanteId?: number | null;
  remitenteSnapshot?: string | null;
  observaciones?: string | null;
  primeraIncidencia: Omit<CrearIncidenciaConCodigoAsignado, 'solicitudSoporteId'>;
};

@Injectable()
export class SolicitudService {
  constructor(
    private readonly database: DatabaseService,
    private readonly repository: SolicitudRepository,
    private readonly incidencias: IncidenciaService,
  ) {}

  registrarSolicitud(input: RegistrarSolicitud) {
    const solicitud = this.solicitud(input);
    return this.database.transaction(async (runner) => {
      const inserted = (await this.repository.insertar(runner, solicitud))[0];
      if (!inserted) throw new Error('No se obtuvo la Solicitud creada.');
      const incidencia = await this.incidencias.crearIncidenciaEnTransaccion(runner, {
        ...input.primeraIncidencia,
        solicitudSoporteId: inserted.solicitudId,
      });
      return { solicitudId: inserted.solicitudId, incidenciaId: incidencia.incidenciaId };
    });
  }

  private solicitud(input: RegistrarSolicitud): SolicitudNuevaFila {
    return {
      referenciasExternas: input.referenciasExternas ?? null,
      asunto: textoRequerido(input.asunto, 'El asunto'),
      descripcion: textoRequerido(input.descripcion, 'La descripcion'),
      unidadSolicitanteId: input.unidadSolicitanteId,
      personaSolicitanteId: input.personaSolicitanteId ?? null,
      remitenteSnapshot: input.remitenteSnapshot ?? null,
      observaciones: input.observaciones ?? null,
    };
  }
}
