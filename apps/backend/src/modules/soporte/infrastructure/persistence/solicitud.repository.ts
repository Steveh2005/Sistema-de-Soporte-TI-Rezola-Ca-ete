import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../../infrastructure/database/database.service';

export type SolicitudNuevaFila = {
  referenciasExternas: string | null;
  asunto: string;
  descripcion: string;
  unidadSolicitanteId: number;
  personaSolicitanteId: number | null;
  remitenteSnapshot: string | null;
  observaciones: string | null;
};

export type SolicitudBloqueadaFila = {
  solicitudId: number;
  unidadSolicitanteId: number;
  rowVersion: Buffer;
};

export type SolicitudResumenFila = {
  solicitudId: number;
  referenciasExternas: string | null;
  fechaRecepcion: Date;
  asunto: string;
  descripcion: string;
  personaSolicitanteId: number | null;
  remitenteSnapshot: string | null;
  observaciones: string | null;
  unidadSolicitanteId: number;
  unidadSolicitanteNombre: string;
  rowVersion: Buffer;
  cantidadIncidencias: number;
  total?: number;
};

@Injectable()
export class SolicitudRepository {
  constructor(private readonly database: DatabaseService) {}

  listarReadModel(input: {
    page: number;
    pageSize: number;
    unidadSolicitanteId?: number;
    fechaRecepcionDesde?: Date;
    fechaRecepcionHasta?: Date;
  }) {
    return this.database.query<SolicitudResumenFila>(
      `WITH solicitudes AS (
        SELECT s.solicitud_soporte_id AS solicitudId,s.referencias_externas AS referenciasExternas,
          s.fecha_recepcion AS fechaRecepcion,s.asunto,s.descripcion,
          s.persona_solicitante_id AS personaSolicitanteId,s.remitente_snapshot AS remitenteSnapshot,
          s.observaciones,s.unidad_solicitante_id AS unidadSolicitanteId,
          u.nombre_oficial AS unidadSolicitanteNombre,s.row_version AS rowVersion,
          COUNT(i.incidencia_id) AS cantidadIncidencias
        FROM sop.solicitud_soporte s
        INNER JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=s.unidad_solicitante_id
        LEFT JOIN sop.incidencia i ON i.solicitud_soporte_id=s.solicitud_soporte_id
        WHERE (@0 IS NULL OR s.unidad_solicitante_id=@0)
          AND (@1 IS NULL OR s.fecha_recepcion>=@1)
          AND (@2 IS NULL OR s.fecha_recepcion<@2)
        GROUP BY s.solicitud_soporte_id,s.referencias_externas,s.fecha_recepcion,s.asunto,s.descripcion,
          s.persona_solicitante_id,s.remitente_snapshot,s.observaciones,s.unidad_solicitante_id,
          u.nombre_oficial,s.row_version
      ) SELECT *,COUNT(*) OVER() AS total FROM solicitudes
      ORDER BY solicitudId DESC OFFSET @3 ROWS FETCH NEXT @4 ROWS ONLY;`,
      [
        input.unidadSolicitanteId ?? null,
        input.fechaRecepcionDesde ?? null,
        input.fechaRecepcionHasta ?? null,
        (input.page - 1) * input.pageSize,
        input.pageSize,
      ],
    );
  }

  obtenerReadModel(solicitudId: number) {
    return this.database.query<SolicitudResumenFila>(
      `SELECT s.solicitud_soporte_id AS solicitudId,s.referencias_externas AS referenciasExternas,
        s.fecha_recepcion AS fechaRecepcion,s.asunto,s.descripcion,
        s.persona_solicitante_id AS personaSolicitanteId,s.remitente_snapshot AS remitenteSnapshot,
        s.observaciones,s.unidad_solicitante_id AS unidadSolicitanteId,
        u.nombre_oficial AS unidadSolicitanteNombre,s.row_version AS rowVersion,
        (SELECT COUNT(*) FROM sop.incidencia i WHERE i.solicitud_soporte_id=s.solicitud_soporte_id) AS cantidadIncidencias
      FROM sop.solicitud_soporte s
      INNER JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=s.unidad_solicitante_id
      WHERE s.solicitud_soporte_id=@0;`,
      [solicitudId],
    );
  }

  bloquear(runner: QueryRunner, solicitudId: number) {
    return runner.query(
      `SELECT solicitud_soporte_id AS solicitudId,unidad_solicitante_id AS unidadSolicitanteId,row_version AS rowVersion
       FROM sop.solicitud_soporte WITH (UPDLOCK,HOLDLOCK) WHERE solicitud_soporte_id=@0;`,
      [solicitudId],
    ) as Promise<SolicitudBloqueadaFila[]>;
  }

  actualizarUnidad(
    runner: QueryRunner,
    solicitudId: number,
    version: Buffer,
    unidadSolicitanteId: number,
  ) {
    return runner.query(
      `UPDATE sop.solicitud_soporte SET unidad_solicitante_id=@2
       OUTPUT inserted.row_version AS rowVersion
       WHERE solicitud_soporte_id=@0 AND row_version=@1;`,
      [solicitudId, version, unidadSolicitanteId],
    ) as Promise<Array<{ rowVersion: Buffer }>>;
  }

  insertar(runner: QueryRunner, data: SolicitudNuevaFila) {
    return runner.query(
      `INSERT sop.solicitud_soporte(referencias_externas,asunto,descripcion,unidad_solicitante_id,persona_solicitante_id,remitente_snapshot,observaciones)
       OUTPUT inserted.solicitud_soporte_id AS solicitudId, inserted.row_version AS rowVersion
       VALUES(@0,@1,@2,@3,@4,@5,@6);`,
      [
        data.referenciasExternas,
        data.asunto,
        data.descripcion,
        data.unidadSolicitanteId,
        data.personaSolicitanteId,
        data.remitenteSnapshot,
        data.observaciones,
      ],
    ) as Promise<Array<{ solicitudId: number; rowVersion: Buffer }>>;
  }
}
