import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../../infrastructure/database/database.service';
import type { Criticidad, Impacto, Prioridad, Severidad } from '../../domain/prioridad.values';

export interface PoliticaFila {
  politicaId: number;
  codigoVersion: string;
  nombre: string;
  descripcion: string | null;
  estado: 'BORRADOR' | 'ACTIVA' | 'INACTIVA';
  vigenteDesde: Date | null;
  vigenteHasta: Date | null;
  observaciones: string | null;
  rowVersion: Buffer;
}
export interface ReglaFila {
  reglaId: number;
  politicaId: number;
  criticidad: Criticidad;
  impacto: Impacto;
  severidad: Severidad;
  prioridadResultante: Prioridad;
  rowVersion: Buffer;
}
export interface NuevaRegla {
  criticidad: Criticidad;
  impacto: Impacto;
  severidad: Severidad;
  prioridadResultante: Prioridad;
}

@Injectable()
export class PoliticaPrioridadRepository {
  constructor(private readonly database: DatabaseService) {}
  listar() {
    return this.database.query<PoliticaFila>(
      `${this.selectPolitica} ORDER BY politica_prioridad_incidencia_id DESC;`,
    );
  }
  obtener(id: number) {
    return this.database.query<PoliticaFila>(
      `${this.selectPolitica} WHERE politica_prioridad_incidencia_id=@0;`,
      [id],
    );
  }
  reglas(id: number) {
    return this.database.query<ReglaFila>(
      `${this.selectRegla} WHERE politica_prioridad_incidencia_id=@0 ORDER BY CASE criticidad WHEN 'NORMAL' THEN 1 WHEN 'ALTA' THEN 2 ELSE 3 END, CASE impacto WHEN 'BAJO' THEN 1 WHEN 'MEDIO' THEN 2 ELSE 3 END, CASE severidad WHEN 'BAJA' THEN 1 WHEN 'MEDIA' THEN 2 ELSE 3 END, regla_politica_prioridad_id;`,
      [id],
    );
  }
  activa() {
    return this.database.query<PoliticaFila>(
      `${this.selectPolitica} WHERE estado='ACTIVA' AND vigente_hasta IS NULL;`,
    );
  }
  activaBloqueada(runner: QueryRunner) {
    return runner.query(
      `${this.selectPolitica} WITH (UPDLOCK,HOLDLOCK) WHERE estado='ACTIVA' AND vigente_hasta IS NULL;`,
    ) as Promise<PoliticaFila[]>;
  }
  reglaActivaBloqueada(
    runner: QueryRunner,
    politicaId: number,
    criticidad: Criticidad,
    impacto: Impacto,
    severidad: Severidad,
  ) {
    return runner.query(
      `${this.selectRegla} WITH (UPDLOCK,HOLDLOCK) WHERE politica_prioridad_incidencia_id=@0 AND criticidad=@1 AND impacto=@2 AND severidad=@3;`,
      [politicaId, criticidad, impacto, severidad],
    ) as Promise<ReglaFila[]>;
  }
  reglaActiva(criticidad: Criticidad, impacto: Impacto, severidad: Severidad) {
    return this.database.query<{
      politicaId: number;
      reglaId: number;
      prioridadResultante: Prioridad;
    }>(
      `SELECT p.politica_prioridad_incidencia_id AS politicaId, r.regla_politica_prioridad_id AS reglaId, r.prioridad_resultante AS prioridadResultante FROM cfg.politica_prioridad_incidencia p INNER JOIN cfg.regla_politica_prioridad r ON r.politica_prioridad_incidencia_id=p.politica_prioridad_incidencia_id WHERE p.estado='ACTIVA' AND p.vigente_hasta IS NULL AND r.criticidad=@0 AND r.impacto=@1 AND r.severidad=@2;`,
      [criticidad, impacto, severidad],
    );
  }
  crear(
    runner: QueryRunner,
    data: Pick<PoliticaFila, 'codigoVersion' | 'nombre' | 'descripcion' | 'observaciones'>,
  ) {
    return runner.query(
      `INSERT cfg.politica_prioridad_incidencia(codigo_version,nombre,descripcion,observaciones) OUTPUT inserted.politica_prioridad_incidencia_id AS politicaId, inserted.row_version AS rowVersion VALUES(@0,@1,@2,@3);`,
      [data.codigoVersion, data.nombre, data.descripcion, data.observaciones],
    ) as Promise<Array<{ politicaId: number; rowVersion: Buffer }>>;
  }
  bloquearConjunto(runner: QueryRunner, targetId: number) {
    return runner.query(
      `SELECT politica_prioridad_incidencia_id AS politicaId FROM cfg.politica_prioridad_incidencia WITH (UPDLOCK,HOLDLOCK) WHERE estado='ACTIVA' OR politica_prioridad_incidencia_id=@0 ORDER BY politica_prioridad_incidencia_id;`,
      [targetId],
    ) as Promise<Array<{ politicaId: number }>>;
  }
  bloquearPolitica(runner: QueryRunner, id: number) {
    return runner.query(
      `${this.selectPolitica} WITH (UPDLOCK,HOLDLOCK) WHERE politica_prioridad_incidencia_id=@0;`,
      [id],
    ) as Promise<PoliticaFila[]>;
  }
  actualizar(
    runner: QueryRunner,
    id: number,
    version: Buffer,
    data: Pick<PoliticaFila, 'codigoVersion' | 'nombre' | 'descripcion' | 'observaciones'>,
  ) {
    return runner.query(
      `UPDATE cfg.politica_prioridad_incidencia SET codigo_version=@2,nombre=@3,descripcion=@4,observaciones=@5 OUTPUT inserted.row_version AS rowVersion WHERE politica_prioridad_incidencia_id=@0 AND row_version=@1;`,
      [id, version, data.codigoVersion, data.nombre, data.descripcion, data.observaciones],
    ) as Promise<Array<{ rowVersion: Buffer }>>;
  }
  bloquearReglas(runner: QueryRunner, policyId: number) {
    return runner.query(
      `${this.selectRegla} WITH (UPDLOCK,HOLDLOCK) WHERE politica_prioridad_incidencia_id=@0 ORDER BY regla_politica_prioridad_id;`,
      [policyId],
    ) as Promise<ReglaFila[]>;
  }
  insertarRegla(runner: QueryRunner, policyId: number, rule: NuevaRegla) {
    return runner.query(
      `INSERT cfg.regla_politica_prioridad(politica_prioridad_incidencia_id,criticidad,impacto,severidad,prioridad_resultante) OUTPUT inserted.regla_politica_prioridad_id AS reglaId, inserted.row_version AS rowVersion VALUES(@0,@1,@2,@3,@4);`,
      [policyId, rule.criticidad, rule.impacto, rule.severidad, rule.prioridadResultante],
    ) as Promise<Array<{ reglaId: number; rowVersion: Buffer }>>;
  }
  bloquearRegla(runner: QueryRunner, ruleId: number) {
    return runner.query(
      `${this.selectRegla} WITH (UPDLOCK,HOLDLOCK) WHERE regla_politica_prioridad_id=@0;`,
      [ruleId],
    ) as Promise<ReglaFila[]>;
  }
  actualizarRegla(runner: QueryRunner, ruleId: number, version: Buffer, rule: NuevaRegla) {
    return runner.query(
      `UPDATE cfg.regla_politica_prioridad SET criticidad=@2,impacto=@3,severidad=@4,prioridad_resultante=@5 OUTPUT inserted.row_version AS rowVersion WHERE regla_politica_prioridad_id=@0 AND row_version=@1;`,
      [ruleId, version, rule.criticidad, rule.impacto, rule.severidad, rule.prioridadResultante],
    ) as Promise<Array<{ rowVersion: Buffer }>>;
  }
  ahoraUtc(runner: QueryRunner) {
    return runner.query(`SELECT CONVERT(DATETIME2(0),SYSUTCDATETIME()) AS ahora;`) as Promise<
      Array<{ ahora: Date }>
    >;
  }
  cerrarActiva(runner: QueryRunner, policyId: number, now: Date) {
    return runner.query(
      `UPDATE cfg.politica_prioridad_incidencia SET estado='INACTIVA',vigente_hasta=@1 WHERE politica_prioridad_incidencia_id=@0 AND estado='ACTIVA';`,
      [policyId, now],
    ) as Promise<unknown>;
  }
  activar(runner: QueryRunner, id: number, version: Buffer, now: Date) {
    return runner.query(
      `UPDATE cfg.politica_prioridad_incidencia SET estado='ACTIVA',vigente_desde=@2,vigente_hasta=NULL OUTPUT inserted.row_version AS rowVersion WHERE politica_prioridad_incidencia_id=@0 AND row_version=@1 AND estado='BORRADOR';`,
      [id, version, now],
    ) as Promise<Array<{ rowVersion: Buffer }>>;
  }
  private readonly selectPolitica = `SELECT politica_prioridad_incidencia_id AS politicaId,codigo_version AS codigoVersion,nombre,descripcion,estado,vigente_desde AS vigenteDesde,vigente_hasta AS vigenteHasta,observaciones,row_version AS rowVersion FROM cfg.politica_prioridad_incidencia`;
  private readonly selectRegla = `SELECT regla_politica_prioridad_id AS reglaId,politica_prioridad_incidencia_id AS politicaId,criticidad,impacto,severidad,prioridad_resultante AS prioridadResultante,row_version AS rowVersion FROM cfg.regla_politica_prioridad`;
}
