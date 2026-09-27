import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { IncidenciaService, type CrearIncidenciaConCodigoAsignado } from './incidencia.service';
import { SoporteError } from '../domain/soporte.errors';
import { decodeVersion, encodeVersion, textoRequerido } from '../domain/soporte.values';
import {
  SolicitudRepository,
  type SolicitudNuevaFila,
} from '../infrastructure/persistence/solicitud.repository';
import { IncidenciaRepository } from '../infrastructure/persistence/incidencia.repository';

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

export type ActualizarUnidadSolicitud = {
  unidadSolicitanteId: number;
  version: string;
};

@Injectable()
export class SolicitudService {
  constructor(
    private readonly database: DatabaseService,
    private readonly repository: SolicitudRepository,
    private readonly incidencias: IncidenciaService,
    private readonly incidenciaRepository: IncidenciaRepository,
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

  actualizarUnidad(solicitudId: number, input: ActualizarUnidadSolicitud) {
    return this.database.transaction(async (runner) => {
      const solicitud = (await this.repository.bloquear(runner, solicitudId))[0];
      if (!solicitud)
        throw this.error('SOPORTE_SOLICITUD_NO_ENCONTRADA', 'La Solicitud no existe.', 404);

      const versionEsperada = decodeVersion(input.version);
      if (!Buffer.from(solicitud.rowVersion).equals(versionEsperada))
        throw this.error(
          'SOPORTE_SOLICITUD_VERSION_CONFLICTO',
          'La solicitud fue modificada por otra operacion.',
          409,
        );
      if (solicitud.unidadSolicitanteId === input.unidadSolicitanteId)
        return { solicitudId, version: encodeVersion(Buffer.from(solicitud.rowVersion)) };

      const incidencias = await this.incidenciaRepository.bloquearIncidenciasPorSolicitud(
        runner,
        solicitudId,
      );
      if (incidencias.length === 0)
        throw this.error(
          'SOPORTE_SOLICITUD_SIN_INCIDENCIAS',
          'La solicitud no tiene incidencias asociadas.',
          409,
        );

      const estadosActuales = new Map<number, string | undefined>();
      for (const incidencia of incidencias) {
        const estados = await this.incidenciaRepository.cadenaEstados(
          runner,
          incidencia.incidenciaId,
        );
        estadosActuales.set(incidencia.incidenciaId, estados[0]?.estadoNuevo);
      }

      const changed = (
        await this.repository.actualizarUnidad(
          runner,
          solicitudId,
          versionEsperada,
          input.unidadSolicitanteId,
        )
      )[0];
      if (!changed)
        throw this.error(
          'SOPORTE_SOLICITUD_VERSION_CONFLICTO',
          'La solicitud fue modificada por otra operacion.',
          409,
        );

      for (const incidencia of incidencias) {
        const estado = estadosActuales.get(incidencia.incidenciaId);
        if (estado === 'CERRADA' || estado === 'ANULADA') continue;
        await this.incidencias.insertarNuevaDeterminacionCalculada(
          runner,
          incidencia.incidenciaId,
          incidencia.impacto,
          incidencia.severidad,
          input.unidadSolicitanteId,
        );
      }

      return { solicitudId, version: encodeVersion(Buffer.from(changed.rowVersion)) };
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

  private error(code: string, message: string, status: 404 | 409) {
    return new SoporteError(code, message, status);
  }
}
