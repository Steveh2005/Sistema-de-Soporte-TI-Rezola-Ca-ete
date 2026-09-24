import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../../infrastructure/database/database.service';

export interface AsignacionFila {
  asignacionId: number;
  modalidad: string;
  unidadOrganizacionalId: number;
  unidadNombre?: string;
  personaId: number | null;
  personaNombre?: string | null;
  vigenteDesde: Date;
  vigenteHasta: Date | null;
  observaciones: string | null;
  rowVersion: Buffer;
}

export interface MovimientoFila {
  movimientoId: number;
  secuencia: number;
  tipoMovimiento?: string;
  unidadOrigenId: number | null;
  unidadOrigenNombre?: string | null;
  ubicacionOrigenId: number | null;
  ubicacionOrigenNombre?: string | null;
  unidadDestinoId: number;
  unidadDestinoNombre?: string;
  ubicacionDestinoId: number;
  ubicacionDestinoNombre?: string;
  fechaEfectiva: Date;
  fechaRegistro?: Date;
  motivo?: string | null;
  observaciones?: string | null;
}

export interface NuevaAsignacion {
  bienId: number;
  modalidad: string;
  unidadId: number;
  personaId: number | null;
  fecha: Date;
  observaciones: string | null;
}

export interface NuevoMovimiento {
  bienId: number;
  secuencia: number;
  tipo: 'REGULARIZACION_INICIAL' | 'CAMBIO_AMBIENTE' | 'ENTREGA' | 'REASIGNACION';
  fecha: Date;
  unidadOrigenId: number | null;
  ubicacionOrigenId: number | null;
  unidadDestinoId: number;
  ubicacionDestinoId: number;
  motivo: string | null;
  observaciones: string | null;
}

@Injectable()
export class AsignacionMovimientoRepository {
  constructor(private readonly database: DatabaseService) {}

  asignaciones(bienId: number) {
    return this.database.query<AsignacionFila>(
      `SELECT a.asignacion_bien_id AS asignacionId, a.modalidad,
              a.unidad_organizacional_id AS unidadOrganizacionalId, u.nombre_oficial AS unidadNombre,
              a.persona_id AS personaId, CONCAT(p.apellidos, N', ', p.nombres) AS personaNombre,
              a.vigente_desde AS vigenteDesde, a.vigente_hasta AS vigenteHasta,
              a.observaciones, a.row_version AS rowVersion
       FROM inv.asignacion_bien a
       INNER JOIN org.unidad_organizacional u ON u.unidad_organizacional_id = a.unidad_organizacional_id
       LEFT JOIN org.persona p ON p.persona_id = a.persona_id
       WHERE a.bien_tecnologico_id = @0
       ORDER BY a.vigente_desde DESC, a.asignacion_bien_id DESC;`,
      [bienId],
    );
  }

  movimientos(bienId: number) {
    return this.database.query<MovimientoFila>(
      `SELECT m.movimiento_bien_id AS movimientoId, m.secuencia, m.tipo_movimiento AS tipoMovimiento,
              m.unidad_origen_id AS unidadOrigenId, uo.nombre_oficial AS unidadOrigenNombre,
              m.ubicacion_origen_id AS ubicacionOrigenId, lo.nombre AS ubicacionOrigenNombre,
              m.unidad_destino_id AS unidadDestinoId, ud.nombre_oficial AS unidadDestinoNombre,
              m.ubicacion_destino_id AS ubicacionDestinoId, ld.nombre AS ubicacionDestinoNombre,
              m.fecha_efectiva AS fechaEfectiva, m.fecha_registro AS fechaRegistro, m.motivo, m.observaciones
       FROM inv.movimiento_bien m
       LEFT JOIN org.unidad_organizacional uo ON uo.unidad_organizacional_id = m.unidad_origen_id
       LEFT JOIN org.ubicacion_fisica lo ON lo.ubicacion_fisica_id = m.ubicacion_origen_id
       INNER JOIN org.unidad_organizacional ud ON ud.unidad_organizacional_id = m.unidad_destino_id
       INNER JOIN org.ubicacion_fisica ld ON ld.ubicacion_fisica_id = m.ubicacion_destino_id
       WHERE m.bien_tecnologico_id = @0
       ORDER BY m.secuencia DESC;`,
      [bienId],
    );
  }

  bien(runner: QueryRunner, bienId: number) {
    return runner.query(
      'SELECT 1 AS existe FROM inv.bien_tecnologico WHERE bien_tecnologico_id = @0;',
      [bienId],
    ) as Promise<Array<{ existe: number }>>;
  }

  cadenaAsignacion(runner: QueryRunner, bienId: number) {
    return runner.query(
      `SELECT asignacion_bien_id AS asignacionId, modalidad,
              unidad_organizacional_id AS unidadOrganizacionalId, persona_id AS personaId,
              vigente_desde AS vigenteDesde, vigente_hasta AS vigenteHasta, observaciones,
              row_version AS rowVersion
       FROM inv.asignacion_bien WITH (UPDLOCK, HOLDLOCK, INDEX(ix_asignacion_bien_bien_desde))
       WHERE bien_tecnologico_id = @0
       ORDER BY vigente_desde DESC, asignacion_bien_id DESC;`,
      [bienId],
    ) as Promise<AsignacionFila[]>;
  }

  pertenecePersonaUnidad(runner: QueryRunner, personaId: number, unidadId: number, instant: Date) {
    return runner.query(
      `SELECT 1 AS existe
       FROM org.asignacion_organizacional_persona
       WHERE persona_id = @0 AND unidad_organizacional_id = @1
         AND vigente_desde <= @2 AND (vigente_hasta IS NULL OR @2 < vigente_hasta);`,
      [personaId, unidadId, instant],
    ) as Promise<Array<{ existe: number }>>;
  }

  bloquearPersona(runner: QueryRunner, personaId: number) {
    return runner.query(
      `SELECT persona_id AS personaId FROM org.persona WITH (UPDLOCK, HOLDLOCK)
       WHERE persona_id = @0;`,
      [personaId],
    ) as Promise<Array<{ personaId: number }>>;
  }

  unidadActiva(runner: QueryRunner, unidadId: number) {
    return runner.query(
      `SELECT estado FROM org.unidad_organizacional WITH (UPDLOCK, HOLDLOCK)
       WHERE unidad_organizacional_id = @0;`,
      [unidadId],
    ) as Promise<Array<{ estado: string }>>;
  }

  ubicacionActiva(runner: QueryRunner, ubicacionId: number) {
    return runner.query(
      `SELECT estado FROM org.ubicacion_fisica WITH (UPDLOCK, HOLDLOCK)
       WHERE ubicacion_fisica_id = @0;`,
      [ubicacionId],
    ) as Promise<Array<{ estado: string }>>;
  }

  insertarAsignacion(runner: QueryRunner, data: NuevaAsignacion) {
    return runner.query(
      `INSERT INTO inv.asignacion_bien
         (bien_tecnologico_id, modalidad, unidad_organizacional_id, persona_id, vigente_desde, vigente_hasta, observaciones)
       OUTPUT inserted.asignacion_bien_id AS asignacionId, inserted.row_version AS rowVersion
       VALUES (@0, @1, @2, @3, @4, NULL, @5);`,
      [data.bienId, data.modalidad, data.unidadId, data.personaId, data.fecha, data.observaciones],
    ) as Promise<Array<{ asignacionId: number; rowVersion: Buffer }>>;
  }

  cerrarAsignacion(runner: QueryRunner, id: number, fecha: Date, version: Buffer) {
    return runner.query(
      `UPDATE inv.asignacion_bien SET vigente_hasta = @1
       OUTPUT inserted.row_version AS rowVersion
       WHERE asignacion_bien_id = @0 AND row_version = @2 AND vigente_hasta IS NULL;`,
      [id, fecha, version],
    ) as Promise<Array<{ rowVersion: Buffer }>>;
  }

  cadenaMovimiento(runner: QueryRunner, bienId: number) {
    return runner.query(
      `SELECT movimiento_bien_id AS movimientoId, secuencia,
              unidad_destino_id AS unidadDestinoId, ubicacion_destino_id AS ubicacionDestinoId,
              fecha_efectiva AS fechaEfectiva
       FROM inv.movimiento_bien WITH (UPDLOCK, HOLDLOCK, INDEX(ix_movimiento_bien_bien_secuencia_desc))
       WHERE bien_tecnologico_id = @0
       ORDER BY secuencia DESC;`,
      [bienId],
    ) as Promise<MovimientoFila[]>;
  }

  insertarMovimiento(runner: QueryRunner, data: NuevoMovimiento) {
    return runner.query(
      `INSERT INTO inv.movimiento_bien
         (bien_tecnologico_id, secuencia, tipo_movimiento, fecha_efectiva,
          unidad_origen_id, ubicacion_origen_id, unidad_destino_id, ubicacion_destino_id, motivo, observaciones)
       OUTPUT inserted.movimiento_bien_id AS movimientoId
       VALUES (@0, @1, @2, @3, @4, @5, @6, @7, @8, @9);`,
      [
        data.bienId,
        data.secuencia,
        data.tipo,
        data.fecha,
        data.unidadOrigenId,
        data.ubicacionOrigenId,
        data.unidadDestinoId,
        data.ubicacionDestinoId,
        data.motivo,
        data.observaciones,
      ],
    ) as Promise<Array<{ movimientoId: number }>>;
  }
}
