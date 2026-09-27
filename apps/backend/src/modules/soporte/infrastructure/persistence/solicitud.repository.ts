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

@Injectable()
export class SolicitudRepository {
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
