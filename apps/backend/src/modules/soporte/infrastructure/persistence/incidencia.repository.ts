import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../../infrastructure/database/database.service';
import type {
  EstadoIncidencia,
  ImpactoIncidencia,
  SeveridadIncidencia,
} from '../../domain/soporte.values';

export type IncidenciaFila = {
  incidenciaId: number;
  codigo: string;
  solicitudSoporteId: number;
  clasificacionIncidenciaId: number;
  bienTecnologicoId: number | null;
  referenciaOriginalBien: string | null;
  problema: string;
  impacto: ImpactoIncidencia;
  severidad: SeveridadIncidencia;
  observaciones: string | null;
  rowVersion: Buffer;
};
export type EstadoFila = {
  cambioEstadoId: number;
  incidenciaId: number;
  secuencia: number;
  estadoAnterior: EstadoIncidencia | null;
  estadoNuevo: EstadoIncidencia;
  fecha: Date;
  motivo: string | null;
  observaciones: string | null;
};
export type DeterminacionFila = {
  determinacionPrioridadId: number;
  incidenciaId: number;
  secuencia: number;
  criticidadSnapshot: string;
  impactoSnapshot: ImpactoIncidencia;
  severidadSnapshot: SeveridadIncidencia;
  prioridadSnapshot: string;
  reglaPoliticaPrioridadId: number | null;
  fecha: Date;
};
export type AjusteManualDeterminacion = {
  incidenciaId: number;
  secuencia: number;
  criticidadSnapshot: string;
  impactoSnapshot: ImpactoIncidencia;
  severidadSnapshot: SeveridadIncidencia;
  prioridadSnapshot: string;
  motivoAjuste: string;
};

@Injectable()
export class IncidenciaRepository {
  constructor(private readonly database: DatabaseService) {}

  obtener(id: number) {
    return this.database.query<IncidenciaFila>(`${this.selectIncidencia} WHERE incidencia_id=@0;`, [
      id,
    ]);
  }
  estados(id: number) {
    return this.database.query<EstadoFila>(
      `${this.selectEstado} WHERE incidencia_id=@0 ORDER BY secuencia ASC;`,
      [id],
    );
  }
  determinaciones(id: number) {
    return this.database.query<DeterminacionFila>(
      `${this.selectDeterminacion} WHERE incidencia_id=@0 ORDER BY secuencia ASC;`,
      [id],
    );
  }
  bloquearSolicitud(runner: QueryRunner, id: number) {
    return runner.query(
      `SELECT solicitud_soporte_id AS solicitudId, unidad_solicitante_id AS unidadId
       FROM sop.solicitud_soporte WITH (UPDLOCK,HOLDLOCK) WHERE solicitud_soporte_id=@0;`,
      [id],
    ) as Promise<Array<{ solicitudId: number; unidadId: number }>>;
  }
  clasificacionBloqueada(runner: QueryRunner, id: number) {
    return runner.query(
      `SELECT clasificacion_incidencia_id AS clasificacionId, estado
       FROM sop.clasificacion_incidencia WITH (UPDLOCK,HOLDLOCK) WHERE clasificacion_incidencia_id=@0;`,
      [id],
    ) as Promise<Array<{ clasificacionId: number; estado: string }>>;
  }
  bienExiste(runner: QueryRunner, id: number) {
    return runner.query(
      `SELECT bien_tecnologico_id AS bienId FROM inv.bien_tecnologico WITH (UPDLOCK,HOLDLOCK) WHERE bien_tecnologico_id=@0;`,
      [id],
    ) as Promise<Array<{ bienId: number }>>;
  }
  obtenerSiguienteCodigoIncidencia(runner: QueryRunner) {
    return runner.query(
      `SELECT NEXT VALUE FOR sop.seq_codigo_incidencia AS correlativo;`,
    ) as Promise<Array<{ correlativo: bigint | number | string }>>;
  }
  insertarIncidencia(
    runner: QueryRunner,
    data: Omit<IncidenciaFila, 'incidenciaId' | 'rowVersion'>,
  ) {
    return runner.query(
      `INSERT sop.incidencia(codigo,solicitud_soporte_id,clasificacion_incidencia_id,bien_tecnologico_id,referencia_original_bien,problema,impacto,severidad,observaciones)
       OUTPUT inserted.incidencia_id AS incidenciaId, inserted.row_version AS rowVersion
       VALUES(@0,@1,@2,@3,@4,@5,@6,@7,@8);`,
      [
        data.codigo,
        data.solicitudSoporteId,
        data.clasificacionIncidenciaId,
        data.bienTecnologicoId,
        data.referenciaOriginalBien,
        data.problema,
        data.impacto,
        data.severidad,
        data.observaciones,
      ],
    ) as Promise<Array<{ incidenciaId: number; rowVersion: Buffer }>>;
  }
  bloquearIncidencia(runner: QueryRunner, id: number) {
    return runner.query(
      `${this.selectIncidencia} WITH (UPDLOCK,HOLDLOCK) WHERE incidencia_id=@0;`,
      [id],
    ) as Promise<IncidenciaFila[]>;
  }
  bloquearIncidenciasPorSolicitud(runner: QueryRunner, solicitudSoporteId: number) {
    return runner.query(
      `${this.selectIncidencia} WITH (UPDLOCK,HOLDLOCK)
       WHERE solicitud_soporte_id=@0 ORDER BY incidencia_id ASC;`,
      [solicitudSoporteId],
    ) as Promise<IncidenciaFila[]>;
  }
  actualizarImpactoSeveridad(
    runner: QueryRunner,
    id: number,
    version: Buffer,
    impacto: ImpactoIncidencia,
    severidad: SeveridadIncidencia,
  ) {
    return runner.query(
      `UPDATE sop.incidencia SET impacto=@2,severidad=@3
       OUTPUT inserted.row_version AS rowVersion
       WHERE incidencia_id=@0 AND row_version=@1;`,
      [id, version, impacto, severidad],
    ) as Promise<Array<{ rowVersion: Buffer }>>;
  }
  actualizarBienTecnologico(
    runner: QueryRunner,
    id: number,
    version: Buffer,
    bienTecnologicoId: number | null,
  ) {
    return runner.query(
      `UPDATE sop.incidencia SET bien_tecnologico_id=@2
       OUTPUT inserted.row_version AS rowVersion
       WHERE incidencia_id=@0 AND row_version=@1;`,
      [id, version, bienTecnologicoId],
    ) as Promise<Array<{ rowVersion: Buffer }>>;
  }
  cadenaEstados(runner: QueryRunner, id: number) {
    return runner.query(
      `${this.selectEstado} WITH (UPDLOCK,HOLDLOCK) WHERE incidencia_id=@0 ORDER BY secuencia DESC;`,
      [id],
    ) as Promise<EstadoFila[]>;
  }
  cadenaDeterminaciones(runner: QueryRunner, id: number) {
    return runner.query(
      `${this.selectDeterminacion} WITH (UPDLOCK,HOLDLOCK) WHERE incidencia_id=@0 ORDER BY secuencia DESC;`,
      [id],
    ) as Promise<DeterminacionFila[]>;
  }
  insertarEstado(runner: QueryRunner, data: Omit<EstadoFila, 'cambioEstadoId' | 'fecha'>) {
    return runner.query(
      `INSERT sop.cambio_estado_incidencia(incidencia_id,secuencia,estado_anterior,estado_nuevo,motivo,observaciones)
       OUTPUT inserted.cambio_estado_incidencia_id AS cambioEstadoId, inserted.fecha
       VALUES(@0,@1,@2,@3,@4,@5);`,
      [
        data.incidenciaId,
        data.secuencia,
        data.estadoAnterior,
        data.estadoNuevo,
        data.motivo,
        data.observaciones,
      ],
    ) as Promise<Array<{ cambioEstadoId: number; fecha: Date }>>;
  }
  insertarDeterminacion(
    runner: QueryRunner,
    data: Omit<DeterminacionFila, 'determinacionPrioridadId' | 'fecha'>,
  ) {
    return runner.query(
      `INSERT sop.determinacion_prioridad_incidencia(incidencia_id,secuencia,tipo,criticidad_snapshot,impacto_snapshot,severidad_snapshot,prioridad_snapshot,regla_politica_prioridad_id,motivo_ajuste)
       OUTPUT inserted.determinacion_prioridad_incidencia_id AS determinacionPrioridadId, inserted.fecha
       VALUES(@0,@1,'CALCULADA',@2,@3,@4,@5,@6,NULL);`,
      [
        data.incidenciaId,
        data.secuencia,
        data.criticidadSnapshot,
        data.impactoSnapshot,
        data.severidadSnapshot,
        data.prioridadSnapshot,
        data.reglaPoliticaPrioridadId,
      ],
    ) as Promise<Array<{ determinacionPrioridadId: number; fecha: Date }>>;
  }
  insertarAjusteManual(runner: QueryRunner, data: AjusteManualDeterminacion) {
    return runner.query(
      `INSERT sop.determinacion_prioridad_incidencia(incidencia_id,secuencia,tipo,criticidad_snapshot,impacto_snapshot,severidad_snapshot,prioridad_snapshot,regla_politica_prioridad_id,motivo_ajuste)
       OUTPUT inserted.determinacion_prioridad_incidencia_id AS determinacionPrioridadId, inserted.fecha
       VALUES(@0,@1,'AJUSTE_MANUAL',@2,@3,@4,@5,NULL,@6);`,
      [
        data.incidenciaId,
        data.secuencia,
        data.criticidadSnapshot,
        data.impactoSnapshot,
        data.severidadSnapshot,
        data.prioridadSnapshot,
        data.motivoAjuste,
      ],
    ) as Promise<Array<{ determinacionPrioridadId: number; fecha: Date }>>;
  }
  unidadCriticidad(runner: QueryRunner, unidadId: number) {
    return runner.query(
      `SELECT unidad_organizacional_id AS unidadId, unidad_padre_id AS unidadPadreId, criticidad_configurada AS criticidadConfigurada
       FROM org.unidad_organizacional WITH (UPDLOCK,HOLDLOCK) WHERE unidad_organizacional_id=@0;`,
      [unidadId],
    ) as Promise<
      Array<{
        unidadId: number;
        unidadPadreId: number | null;
        criticidadConfigurada: string | null;
      }>
    >;
  }
  private readonly selectIncidencia = `SELECT incidencia_id AS incidenciaId,codigo,solicitud_soporte_id AS solicitudSoporteId,clasificacion_incidencia_id AS clasificacionIncidenciaId,bien_tecnologico_id AS bienTecnologicoId,referencia_original_bien AS referenciaOriginalBien,problema,impacto,severidad,observaciones,row_version AS rowVersion FROM sop.incidencia`;
  private readonly selectEstado = `SELECT cambio_estado_incidencia_id AS cambioEstadoId,incidencia_id AS incidenciaId,secuencia,estado_anterior AS estadoAnterior,estado_nuevo AS estadoNuevo,fecha,motivo,observaciones FROM sop.cambio_estado_incidencia`;
  private readonly selectDeterminacion = `SELECT determinacion_prioridad_incidencia_id AS determinacionPrioridadId,incidencia_id AS incidenciaId,secuencia,criticidad_snapshot AS criticidadSnapshot,impacto_snapshot AS impactoSnapshot,severidad_snapshot AS severidadSnapshot,prioridad_snapshot AS prioridadSnapshot,regla_politica_prioridad_id AS reglaPoliticaPrioridadId,fecha FROM sop.determinacion_prioridad_incidencia`;
}
