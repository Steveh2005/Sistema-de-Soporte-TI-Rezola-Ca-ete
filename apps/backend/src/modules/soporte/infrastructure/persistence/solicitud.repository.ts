import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';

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

@Injectable()
export class SolicitudRepository {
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
