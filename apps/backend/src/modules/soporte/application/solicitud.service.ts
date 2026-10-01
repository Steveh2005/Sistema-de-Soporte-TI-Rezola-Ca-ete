import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { IncidenciaService, type CrearIncidencia } from './incidencia.service';
import { SoporteError } from '../domain/soporte.errors';
import { decodeVersion, encodeVersion, textoRequerido } from '../domain/soporte.values';
import {
  SolicitudRepository,
  type SolicitudNuevaFila,
} from '../infrastructure/persistence/solicitud.repository';
import {
  IncidenciaRepository,
  type IncidenciaResumenFila,
} from '../infrastructure/persistence/incidencia.repository';

export type RegistrarSolicitud = {
  referenciasExternas?: string | null;
  asunto: string;
  descripcion: string;
  unidadSolicitanteId: number;
  personaSolicitanteId?: number | null;
  remitenteSnapshot?: string | null;
  observaciones?: string | null;
  primeraIncidencia: Omit<CrearIncidencia, 'solicitudSoporteId'>;
};

export type ActualizarUnidadSolicitud = {
  unidadSolicitanteId: number;
  version: string;
};

export type ConsultaSolicitudes = {
  page?: number;
  pageSize?: number;
  unidadSolicitanteId?: number;
  fechaRecepcionDesde?: Date;
  fechaRecepcionHasta?: Date;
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

  async listar(input: ConsultaSolicitudes = {}) {
    const query = this.normalizarConsulta(input);
    const rows = await this.repository.listarReadModel(query);
    const total = Number(rows[0]?.total ?? 0);
    return {
      items: rows.map(
        (row: import('../infrastructure/persistence/solicitud.repository').SolicitudResumenFila) =>
          this.mapResumen(row),
      ),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        totalItems: total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  }

  async obtenerDetalle(solicitudId: number) {
    const solicitud = (await this.repository.obtenerReadModel(solicitudId))[0];
    if (!solicitud)
      throw this.error('SOPORTE_SOLICITUD_NO_ENCONTRADA', 'La Solicitud no existe.', 404);
    const incidencias = await this.incidenciaRepository.listarReadModelPorSolicitud(solicitudId);
    return {
      ...this.mapResumen(solicitud),
      incidencias: incidencias.map((row) => this.mapIncidencia(row)),
    };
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
          'La solicitud fue modificada por otra operación.',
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
          'La solicitud fue modificada por otra operación.',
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

  private normalizarConsulta(input: ConsultaSolicitudes) {
    return {
      page: input.page && input.page > 0 ? Math.floor(input.page) : 1,
      pageSize: input.pageSize && input.pageSize > 0 ? Math.floor(input.pageSize) : 25,
      ...(input.unidadSolicitanteId === undefined
        ? {}
        : { unidadSolicitanteId: input.unidadSolicitanteId }),
      ...(input.fechaRecepcionDesde ? { fechaRecepcionDesde: input.fechaRecepcionDesde } : {}),
      ...(input.fechaRecepcionHasta ? { fechaRecepcionHasta: input.fechaRecepcionHasta } : {}),
    };
  }

  private mapResumen(row: {
    rowVersion: Buffer;
    unidadSolicitanteId: number;
    unidadSolicitanteNombre: string;
    fechaRecepcion: Date;
    total?: number;
    [key: string]: unknown;
  }) {
    const { rowVersion, unidadSolicitanteId, unidadSolicitanteNombre, fechaRecepcion, ...value } =
      row;
    delete value.total;
    return {
      ...value,
      fechaRecepcion: new Date(fechaRecepcion).toISOString(),
      unidadSolicitante: { unidadId: unidadSolicitanteId, nombre: unidadSolicitanteNombre },
      version: encodeVersion(Buffer.from(rowVersion)),
    };
  }

  private mapIncidencia(row: IncidenciaResumenFila) {
    const { rowVersion, ...value } = row;
    return {
      ...value,
      incidenciaId: row.incidenciaId,
      codigo: row.codigo,
      solicitudId: row.solicitudSoporteId,
      clasificacion: {
        clasificacionIncidenciaId: row.clasificacionIncidenciaId,
        codigo: row.clasificacionCodigo,
        nombre: row.clasificacionNombre,
      },
      unidadSolicitante: {
        unidadId: row.unidadSolicitanteId,
        nombre: row.unidadSolicitanteNombre,
      },
      version: encodeVersion(Buffer.from(rowVersion)),
    };
  }

  private error(code: string, message: string, status: 404 | 409) {
    return new SoporteError(code, message, status);
  }
}
