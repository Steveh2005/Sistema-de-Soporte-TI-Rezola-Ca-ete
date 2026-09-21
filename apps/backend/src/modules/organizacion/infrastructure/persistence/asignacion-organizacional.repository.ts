/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../../infrastructure/database/database.service';
import * as organizacion_errors_1 from '../../domain/organizacion.errors';
import type { AsignacionOrganizacionalRepository } from '../../domain/repositories/organizacion.repositories';
import { page, mapAsignacion, audit } from './shared/persistence.helpers';

@Injectable()
export class SqlAsignacionOrganizacionalRepository implements AsignacionOrganizacionalRepository {
  database: DatabaseService;
  constructor(database: DatabaseService) {
    this.database = database;
  }
  async assign(input: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      await this.lockUsablePersona(runner, input.personaId);
      await this.assertUsableUnit(runner, input.unidadId);
      await this.assertNoOverlap(runner, input.personaId, input.vigenteDesde, input.vigenteHasta);
      const rows = await runner.query(
        `INSERT INTO org.asignacion_organizacional_persona
         (persona_id, unidad_organizacional_id, cargo_referencia,
          vigente_desde, vigente_hasta, observaciones)
         OUTPUT inserted.asignacion_organizacional_persona_id AS asignacionId,
                inserted.persona_id AS personaId,
                inserted.unidad_organizacional_id AS unidadId,
                inserted.cargo_referencia AS cargoReferencia,
                inserted.vigente_desde AS vigenteDesde,
                inserted.vigente_hasta AS vigenteHasta, inserted.observaciones
         VALUES (@0, @1, @2, @3, @4, @5);`,
        [
          input.personaId,
          input.unidadId,
          input.cargoReferencia,
          input.vigenteDesde,
          input.vigenteHasta,
          input.observaciones,
        ],
      );
      await audit(
        runner,
        actor,
        'ASIGNAR_PERSONA_UNIDAD',
        'AsignacionOrganizacionalPersona',
        rows[0].asignacionId,
      );
      return mapAsignacion(rows[0]);
    });
  }
  async reassign(personaId: any, input: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      await this.lockUsablePersona(runner, personaId);
      await this.assertUsableUnit(runner, input.unidadId);
      const open = await runner.query(
        `SELECT asignacion_organizacional_persona_id AS asignacionId,
                vigente_desde AS vigenteDesde
         FROM org.asignacion_organizacional_persona WITH (UPDLOCK, HOLDLOCK)
         WHERE persona_id = @0 AND vigente_hasta IS NULL;`,
        [personaId],
      );
      if (!open[0] || input.instante <= open[0].vigenteDesde) {
        throw new organizacion_errors_1.OrganizacionError(
          open[0] ? 'ORGANIZACION_INTERVALO_INVALIDO' : 'ORGANIZACION_ASIGNACION_NO_ABIERTA',
          open[0]
            ? 'El instante de reasignación debe ser posterior al inicio vigente.'
            : 'La Persona no tiene una asignación abierta.',
          409,
          { personaId },
        );
      }
      await this.assertNoOverlap(runner, personaId, input.instante, null, open[0].asignacionId);
      const update = await runner.query(
        `UPDATE org.asignacion_organizacional_persona
         SET vigente_hasta = @1
         WHERE asignacion_organizacional_persona_id = @0 AND vigente_hasta IS NULL;
         SELECT @@ROWCOUNT AS affected;`,
        [open[0].asignacionId, input.instante],
      );
      if (update[0]?.affected !== 1) {
        throw new organizacion_errors_1.OrganizacionError(
          'ORGANIZACION_ASIGNACION_NO_ABIERTA',
          'La asignación ya fue finalizada.',
          409,
        );
      }
      const rows = await runner.query(
        `INSERT INTO org.asignacion_organizacional_persona
         (persona_id, unidad_organizacional_id, cargo_referencia,
          vigente_desde, vigente_hasta, observaciones)
         OUTPUT inserted.asignacion_organizacional_persona_id AS asignacionId,
                inserted.persona_id AS personaId,
                inserted.unidad_organizacional_id AS unidadId,
                inserted.cargo_referencia AS cargoReferencia,
                inserted.vigente_desde AS vigenteDesde,
                inserted.vigente_hasta AS vigenteHasta, inserted.observaciones
         VALUES (@0, @1, @2, @3, NULL, @4);`,
        [personaId, input.unidadId, input.cargoReferencia, input.instante, input.observaciones],
      );
      await audit(
        runner,
        actor,
        'REASIGNAR_PERSONA_UNIDAD',
        'AsignacionOrganizacionalPersona',
        rows[0].asignacionId,
      );
      return mapAsignacion(rows[0]);
    });
  }
  async finish(id: any, until: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      const initial = await runner.query(
        `SELECT persona_id AS personaId
         FROM org.asignacion_organizacional_persona WHERE asignacion_organizacional_persona_id = @0;`,
        [id],
      );
      if (!initial[0]) {
        throw new organizacion_errors_1.OrganizacionError(
          'ORGANIZACION_ASIGNACION_NO_ABIERTA',
          'La asignación no existe o no está abierta.',
          409,
        );
      }
      await this.lockPersona(runner, initial[0].personaId);
      const rows = await runner.query(
        `UPDATE org.asignacion_organizacional_persona
         SET vigente_hasta = @1
         OUTPUT inserted.asignacion_organizacional_persona_id AS asignacionId,
                inserted.persona_id AS personaId,
                inserted.unidad_organizacional_id AS unidadId,
                inserted.cargo_referencia AS cargoReferencia,
                inserted.vigente_desde AS vigenteDesde,
                inserted.vigente_hasta AS vigenteHasta, inserted.observaciones
         WHERE asignacion_organizacional_persona_id = @0
           AND vigente_hasta IS NULL AND @1 > vigente_desde;`,
        [id, until],
      );
      if (!rows[0]) {
        throw new organizacion_errors_1.OrganizacionError(
          'ORGANIZACION_ASIGNACION_NO_ABIERTA',
          'La asignación ya fue finalizada o el intervalo no es válido.',
          409,
          { asignacionId: id },
        );
      }
      await audit(
        runner,
        actor,
        'FINALIZAR_ASIGNACION_ORGANIZACIONAL',
        'AsignacionOrganizacionalPersona',
        id,
      );
      return mapAsignacion(rows[0]);
    });
  }
  async people(pageNumber: any, pageSize: any, search: any) {
    const rows: any[] = await this.database.query(
      `SELECT persona_id AS personaId, nombres, apellidos, estado, COUNT(*) OVER() AS total
       FROM org.persona
       WHERE (@0 IS NULL OR nombres LIKE '%' + @0 + '%' OR apellidos LIKE '%' + @0 + '%')
       ORDER BY apellidos, nombres, persona_id
       OFFSET @1 ROWS FETCH NEXT @2 ROWS ONLY;`,
      [search ?? null, (pageNumber - 1) * pageSize, pageSize],
    );
    return page({ rows, total: rows[0]?.total ?? 0 }, pageNumber, pageSize);
  }
  async history(personaId: any) {
    await this.assertPersonaExists(personaId);
    return (
      await this.database.query(
        `SELECT asignacion_organizacional_persona_id AS asignacionId,
                persona_id AS personaId, unidad_organizacional_id AS unidadId,
                cargo_referencia AS cargoReferencia, vigente_desde AS vigenteDesde,
                vigente_hasta AS vigenteHasta, observaciones
         FROM org.asignacion_organizacional_persona
         WHERE persona_id = @0 ORDER BY vigente_desde DESC;`,
        [personaId],
      )
    ).map(mapAsignacion);
  }
  async peopleByUnit(unitId: any, instant: any, pageNumber: any, pageSize: any) {
    const rows: any[] = await this.database.query(
      `SELECT p.persona_id AS personaId, p.nombres, p.apellidos, p.estado,
              COUNT(*) OVER() AS total
       FROM org.asignacion_organizacional_persona a
       INNER JOIN org.persona p ON p.persona_id = a.persona_id
       WHERE a.unidad_organizacional_id = @0 AND a.vigente_desde <= @1
         AND (a.vigente_hasta IS NULL OR @1 < a.vigente_hasta)
       ORDER BY p.apellidos, p.nombres, p.persona_id
       OFFSET @2 ROWS FETCH NEXT @3 ROWS ONLY;`,
      [unitId, instant, (pageNumber - 1) * pageSize, pageSize],
    );
    return page({ rows, total: rows[0]?.total ?? 0 }, pageNumber, pageSize);
  }
  async lockPersona(runner: any, personaId: any) {
    const rows = await runner.query(
      `SELECT estado FROM org.persona WITH (UPDLOCK, HOLDLOCK) WHERE persona_id = @0;`,
      [personaId],
    );
    if (!rows[0]) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_PERSONA_NO_ENCONTRADA',
        'La Persona no existe.',
        404,
      );
    }
    return rows[0];
  }
  async lockUsablePersona(runner: any, personaId: any) {
    const person = await this.lockPersona(runner, personaId);
    if (person.estado !== 'ACTIVO') {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_RECURSO_NO_UTILIZABLE',
        'La Persona no está activa.',
        409,
        { personaId },
      );
    }
  }
  async assertUsableUnit(runner: any, unitId: any) {
    const rows = await runner.query(
      `SELECT estado FROM org.unidad_organizacional WITH (UPDLOCK, HOLDLOCK)
       WHERE unidad_organizacional_id = @0;`,
      [unitId],
    );
    if (!rows[0]) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_UNIDAD_NO_ENCONTRADA',
        'La Unidad no existe.',
        404,
      );
    }
    if (rows[0].estado !== 'ACTIVA') {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_RECURSO_NO_UTILIZABLE',
        'La Unidad no está activa.',
        409,
        { unidadId: unitId },
      );
    }
  }
  async assertNoOverlap(runner: any, personaId: any, from: any, to: any, excludeId: any = null) {
    const rows = await runner.query(
      `SELECT TOP (1) 1 AS solapa
       FROM org.asignacion_organizacional_persona WITH (UPDLOCK, HOLDLOCK)
       WHERE persona_id = @0 AND (@3 IS NULL OR asignacion_organizacional_persona_id <> @3)
         AND (@2 IS NULL OR vigente_desde < @2)
         AND (vigente_hasta IS NULL OR vigente_hasta > @1);`,
      [personaId, from, to, excludeId ?? null],
    );
    if (rows[0]) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_ASIGNACION_SOLAPADA',
        'La Persona ya tiene una asignación organizacional en ese intervalo.',
        409,
        { personaId },
      );
    }
  }
  async assertPersonaExists(personaId: any) {
    const rows = await this.database.query(
      `SELECT 1 AS existe FROM org.persona WHERE persona_id = @0;`,
      [personaId],
    );
    if (!rows[0]) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_PERSONA_NO_ENCONTRADA',
        'La Persona no existe.',
        404,
      );
    }
  }
}
