/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../../infrastructure/database/database.service';
import * as organizacion_errors_1 from '../../domain/organizacion.errors';
import type { AsignacionFuncionInstitucionalRepository } from '../../domain/repositories/organizacion.repositories';
import { page, mapAsignacionFuncion, audit } from './shared/persistence.helpers';

@Injectable()
export class SqlAsignacionFuncionInstitucionalRepository implements AsignacionFuncionInstitucionalRepository {
  database: DatabaseService;
  constructor(database: DatabaseService) {
    this.database = database;
  }
  async assign(input: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      await this.lockUsablePersona(runner, input.personaId);
      await this.assertUsableFunction(runner, input.funcionId);
      await this.assertNoOverlap(
        runner,
        input.personaId,
        input.funcionId,
        input.vigenteDesde,
        input.vigenteHasta,
      );
      const rows = await runner.query(
        `INSERT INTO org.asignacion_funcion_institucional
         (persona_id, funcion_institucional_id, modalidad, vigente_desde, vigente_hasta, observaciones)
         OUTPUT inserted.asignacion_funcion_institucional_id AS asignacionId,
                inserted.persona_id AS personaId,
                inserted.funcion_institucional_id AS funcionId,
                inserted.modalidad, inserted.vigente_desde AS vigenteDesde,
                inserted.vigente_hasta AS vigenteHasta, inserted.observaciones
         VALUES (@0, @1, @2, @3, @4, @5);`,
        [
          input.personaId,
          input.funcionId,
          input.modalidad,
          input.vigenteDesde,
          input.vigenteHasta,
          input.observaciones,
        ],
      );
      await audit(
        runner,
        actor,
        'ASIGNAR_FUNCION_INSTITUCIONAL',
        'AsignacionFuncionInstitucional',
        rows[0].asignacionId,
      );
      return mapAsignacionFuncion(rows[0]);
    });
  }
  async finishAssignment(id: any, until: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      const initial = await runner.query(
        `SELECT persona_id AS personaId FROM org.asignacion_funcion_institucional
         WHERE asignacion_funcion_institucional_id = @0;`,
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
        `UPDATE org.asignacion_funcion_institucional SET vigente_hasta = @1
         OUTPUT inserted.asignacion_funcion_institucional_id AS asignacionId,
                inserted.persona_id AS personaId,
                inserted.funcion_institucional_id AS funcionId,
                inserted.modalidad, inserted.vigente_desde AS vigenteDesde,
                inserted.vigente_hasta AS vigenteHasta, inserted.observaciones
         WHERE asignacion_funcion_institucional_id = @0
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
        'FINALIZAR_FUNCION_INSTITUCIONAL',
        'AsignacionFuncionInstitucional',
        id,
      );
      return mapAsignacionFuncion(rows[0]);
    });
  }
  async history(personaId: any) {
    const person = await this.database.query(
      `SELECT 1 AS existe FROM org.persona WHERE persona_id = @0;`,
      [personaId],
    );
    if (!person[0]) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_PERSONA_NO_ENCONTRADA',
        'La Persona no existe.',
        404,
      );
    }
    return (
      await this.database.query(
        `SELECT asignacion_funcion_institucional_id AS asignacionId,
                persona_id AS personaId, funcion_institucional_id AS funcionId,
                modalidad, vigente_desde AS vigenteDesde,
                vigente_hasta AS vigenteHasta, observaciones
         FROM org.asignacion_funcion_institucional
         WHERE persona_id = @0 ORDER BY vigente_desde DESC;`,
        [personaId],
      )
    ).map(mapAsignacionFuncion);
  }
  async peopleByFunction(functionId: any, instant: any, pageNumber: any, pageSize: any) {
    const rows: any[] = await this.database.query(
      `SELECT p.persona_id AS personaId, p.nombres, p.apellidos, p.estado,
              COUNT(*) OVER() AS total
       FROM org.asignacion_funcion_institucional a
       INNER JOIN org.persona p ON p.persona_id = a.persona_id
       WHERE a.funcion_institucional_id = @0 AND a.vigente_desde <= @1
         AND (a.vigente_hasta IS NULL OR @1 < a.vigente_hasta)
       ORDER BY p.apellidos, p.nombres, p.persona_id
       OFFSET @2 ROWS FETCH NEXT @3 ROWS ONLY;`,
      [functionId, instant, (pageNumber - 1) * pageSize, pageSize],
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
    if ((await this.lockPersona(runner, personaId)).estado !== 'ACTIVO') {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_RECURSO_NO_UTILIZABLE',
        'La Persona no está activa.',
        409,
        { personaId },
      );
    }
  }
  async assertUsableFunction(runner: any, functionId: any) {
    const rows = await runner.query(
      `SELECT estado FROM org.funcion_institucional WITH (UPDLOCK, HOLDLOCK)
       WHERE funcion_institucional_id = @0;`,
      [functionId],
    );
    if (!rows[0]) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_FUNCION_NO_ENCONTRADA',
        'La Función no existe.',
        404,
      );
    }
    if (rows[0].estado !== 'ACTIVA') {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_RECURSO_NO_UTILIZABLE',
        'La Función no está activa.',
        409,
        { funcionId: functionId },
      );
    }
  }
  async assertNoOverlap(runner: any, personaId: any, functionId: any, from: any, to: any) {
    const rows = await runner.query(
      `SELECT TOP (1) 1 AS solapa
       FROM org.asignacion_funcion_institucional WITH (UPDLOCK, HOLDLOCK)
       WHERE persona_id = @0 AND funcion_institucional_id = @1
         AND (@3 IS NULL OR vigente_desde < @3)
         AND (vigente_hasta IS NULL OR vigente_hasta > @2);`,
      [personaId, functionId, from, to],
    );
    if (rows[0]) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_ASIGNACION_SOLAPADA',
        'La Persona ya tiene esa Función en el intervalo indicado.',
        409,
        { personaId, funcionId: functionId },
      );
    }
  }
}
