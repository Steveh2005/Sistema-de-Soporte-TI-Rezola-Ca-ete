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
  tipo: 'CALCULADA' | 'AJUSTE_MANUAL';
  motivoAjuste: string | null;
  fecha: Date;
};

export type IncidenciaResumenFila = IncidenciaFila & {
  clasificacionCodigo: string;
  clasificacionNombre: string;
  unidadSolicitanteId: number;
  unidadSolicitanteNombre: string;
  estadoActual: EstadoIncidencia | null;
  secuenciaEstadoActual: number | null;
  prioridadActual: string | null;
  secuenciaPrioridadActual: number | null;
  tipoDeterminacionPrioridadActual: 'CALCULADA' | 'AJUSTE_MANUAL' | null;
  total?: number;
};

export type IncidenciaDetalleFila = IncidenciaResumenFila & {
  solicitudReferenciasExternas: string | null;
  solicitudFechaRecepcion: Date;
  solicitudAsunto: string;
  solicitudDescripcion: string;
  solicitudPersonaSolicitanteId: number | null;
  solicitudRemitenteSnapshot: string | null;
  solicitudObservaciones: string | null;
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

  listarReadModel(input: {
    page: number;
    pageSize: number;
    q?: string;
    solicitudId?: number;
    unidadSolicitanteId?: number;
    clasificacionIncidenciaId?: number;
    estadoActual?: EstadoIncidencia;
    prioridadActual?: string;
    bienTecnologicoId?: number;
  }) {
    return this.database.query<IncidenciaResumenFila>(
      `WITH incidencias AS (
        SELECT ${this.selectResumenIncidencia},COUNT(*) OVER() AS total
        FROM sop.incidencia i
        INNER JOIN sop.solicitud_soporte s ON s.solicitud_soporte_id=i.solicitud_soporte_id
        INNER JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=s.unidad_solicitante_id
        INNER JOIN sop.clasificacion_incidencia c ON c.clasificacion_incidencia_id=i.clasificacion_incidencia_id
        OUTER APPLY (SELECT TOP (1) secuencia,estado_nuevo FROM sop.cambio_estado_incidencia
          WHERE incidencia_id=i.incidencia_id ORDER BY secuencia DESC) e
        OUTER APPLY (SELECT TOP (1) secuencia,prioridad_snapshot,tipo FROM sop.determinacion_prioridad_incidencia
          WHERE incidencia_id=i.incidencia_id ORDER BY secuencia DESC) p
        WHERE (@0 IS NULL OR i.solicitud_soporte_id=@0)
          AND (@1 IS NULL OR s.unidad_solicitante_id=@1)
          AND (@2 IS NULL OR i.clasificacion_incidencia_id=@2)
          AND (@3 IS NULL OR e.estado_nuevo=@3)
          AND (@4 IS NULL OR p.prioridad_snapshot=@4)
          AND (@5 IS NULL OR i.bien_tecnologico_id=@5)
          AND (@6 IS NULL OR i.codigo LIKE '%' + @6 + '%' OR i.problema LIKE '%' + @6 + '%'
            OR i.referencia_original_bien LIKE '%' + @6 + '%')
      ) SELECT * FROM incidencias ORDER BY incidenciaId DESC
      OFFSET @7 ROWS FETCH NEXT @8 ROWS ONLY;`,
      [
        input.solicitudId ?? null,
        input.unidadSolicitanteId ?? null,
        input.clasificacionIncidenciaId ?? null,
        input.estadoActual ?? null,
        input.prioridadActual ?? null,
        input.bienTecnologicoId ?? null,
        input.q?.trim() || null,
        (input.page - 1) * input.pageSize,
        input.pageSize,
      ],
    );
  }

  obtenerReadModel(id: number) {
    return this.database.query<IncidenciaDetalleFila>(
      `SELECT ${this.selectResumenIncidencia},
        s.referencias_externas AS solicitudReferenciasExternas,s.fecha_recepcion AS solicitudFechaRecepcion,
        s.asunto AS solicitudAsunto,s.descripcion AS solicitudDescripcion,
        s.persona_solicitante_id AS solicitudPersonaSolicitanteId,
        s.remitente_snapshot AS solicitudRemitenteSnapshot,s.observaciones AS solicitudObservaciones
      FROM sop.incidencia i
      INNER JOIN sop.solicitud_soporte s ON s.solicitud_soporte_id=i.solicitud_soporte_id
      INNER JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=s.unidad_solicitante_id
      INNER JOIN sop.clasificacion_incidencia c ON c.clasificacion_incidencia_id=i.clasificacion_incidencia_id
      OUTER APPLY (SELECT TOP (1) secuencia,estado_nuevo FROM sop.cambio_estado_incidencia
        WHERE incidencia_id=i.incidencia_id ORDER BY secuencia DESC) e
      OUTER APPLY (SELECT TOP (1) secuencia,prioridad_snapshot,tipo FROM sop.determinacion_prioridad_incidencia
        WHERE incidencia_id=i.incidencia_id ORDER BY secuencia DESC) p
      WHERE i.incidencia_id=@0;`,
      [id],
    );
  }

  listarReadModelPorSolicitud(solicitudId: number) {
    return this.database.query<IncidenciaResumenFila>(
      `SELECT ${this.selectResumenIncidencia}
      FROM sop.incidencia i
      INNER JOIN sop.solicitud_soporte s ON s.solicitud_soporte_id=i.solicitud_soporte_id
      INNER JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=s.unidad_solicitante_id
      INNER JOIN sop.clasificacion_incidencia c ON c.clasificacion_incidencia_id=i.clasificacion_incidencia_id
      OUTER APPLY (SELECT TOP (1) secuencia,estado_nuevo FROM sop.cambio_estado_incidencia
        WHERE incidencia_id=i.incidencia_id ORDER BY secuencia DESC) e
      OUTER APPLY (SELECT TOP (1) secuencia,prioridad_snapshot,tipo FROM sop.determinacion_prioridad_incidencia
        WHERE incidencia_id=i.incidencia_id ORDER BY secuencia DESC) p
      WHERE i.solicitud_soporte_id=@0 ORDER BY i.incidencia_id DESC;`,
      [solicitudId],
    );
  }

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
    data: Omit<DeterminacionFila, 'determinacionPrioridadId' | 'fecha' | 'tipo' | 'motivoAjuste'>,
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
  private readonly selectDeterminacion = `SELECT determinacion_prioridad_incidencia_id AS determinacionPrioridadId,incidencia_id AS incidenciaId,secuencia,tipo,criticidad_snapshot AS criticidadSnapshot,impacto_snapshot AS impactoSnapshot,severidad_snapshot AS severidadSnapshot,prioridad_snapshot AS prioridadSnapshot,regla_politica_prioridad_id AS reglaPoliticaPrioridadId,motivo_ajuste AS motivoAjuste,fecha FROM sop.determinacion_prioridad_incidencia`;
  private readonly selectResumenIncidencia = `i.incidencia_id AS incidenciaId,i.codigo,i.solicitud_soporte_id AS solicitudSoporteId,
    i.clasificacion_incidencia_id AS clasificacionIncidenciaId,i.bien_tecnologico_id AS bienTecnologicoId,
    i.referencia_original_bien AS referenciaOriginalBien,i.problema,i.impacto,i.severidad,i.observaciones,
    i.row_version AS rowVersion,c.codigo AS clasificacionCodigo,c.nombre AS clasificacionNombre,
    s.unidad_solicitante_id AS unidadSolicitanteId,u.nombre_oficial AS unidadSolicitanteNombre,
    e.estado_nuevo AS estadoActual,e.secuencia AS secuenciaEstadoActual,
    p.prioridad_snapshot AS prioridadActual,p.secuencia AS secuenciaPrioridadActual,
    p.tipo AS tipoDeterminacionPrioridadActual`;
}
