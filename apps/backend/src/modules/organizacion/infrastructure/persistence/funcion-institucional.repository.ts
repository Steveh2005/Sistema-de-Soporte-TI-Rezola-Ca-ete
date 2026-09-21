/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@nestjs/common';
import * as typeorm_1 from 'typeorm';
import { DatabaseService } from '../../../../infrastructure/database/database.service';
import * as organizacion_errors_1 from '../../domain/organizacion.errors';
import * as organizacion_orm_entities_1 from '../orm/organizacion.orm-entities';
import type { FuncionInstitucionalRepository } from '../../domain/repositories/organizacion.repositories';
import {
  page,
  mapFuncion,
  mapFuncionEntity,
  isUniqueViolation,
  audit,
  assertVersionedResult,
} from './shared/persistence.helpers';

@Injectable()
export class TypeOrmFuncionInstitucionalRepository implements FuncionInstitucionalRepository {
  database: DatabaseService;
  select = `SELECT funcion_institucional_id AS funcionId, codigo,
    nombre, descripcion, estado, row_version AS rowVersion FROM org.funcion_institucional`;
  constructor(database: DatabaseService) {
    this.database = database;
  }
  async create(input: any, actor: any) {
    try {
      return await this.database.transaction(async (runner: any) => {
        const repository = runner.manager.getRepository(
          organizacion_orm_entities_1.FuncionInstitucionalOrmEntity,
        );
        const created = await repository.save(repository.create({ ...input, estado: 'ACTIVA' }));
        const row = await repository.findOneByOrFail({
          funcionInstitucionalId: created.funcionInstitucionalId,
        });
        await audit(
          runner,
          actor,
          'CREAR_FUNCION_INSTITUCIONAL',
          'FuncionInstitucional',
          row.funcionInstitucionalId,
        );
        return mapFuncionEntity(row);
      });
    } catch (error: any) {
      if (isUniqueViolation(error, 'uq_funcion_institucional_codigo')) {
        throw new organizacion_errors_1.OrganizacionError(
          'ORGANIZACION_CODIGO_FUNCION_DUPLICADO',
          'El código de Función ya existe.',
          409,
          { codigo: input.codigo },
        );
      }
      throw error;
    }
  }
  async update(id: any, input: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      const current = await this.getRow(runner, id);
      const rows = await runner.query(
        `UPDATE org.funcion_institucional SET nombre = @1, descripcion = @2
         OUTPUT inserted.funcion_institucional_id AS funcionId, inserted.codigo,
                inserted.nombre, inserted.descripcion, inserted.estado,
                inserted.row_version AS rowVersion
         WHERE funcion_institucional_id = @0 AND row_version = @3;`,
        [
          id,
          input.nombre ?? current.nombre,
          input.descripcion === undefined ? current.descripcion : input.descripcion,
          input.version,
        ],
      );
      const updated = await assertVersionedResult(
        runner,
        rows,
        'org.funcion_institucional',
        'funcion_institucional_id',
        id,
        'ORGANIZACION_FUNCION_NO_ENCONTRADA',
      );
      await audit(runner, actor, 'ACTUALIZAR_FUNCION_INSTITUCIONAL', 'FuncionInstitucional', id);
      return mapFuncion(updated);
    });
  }
  async setActive(id: any, active: any, version: any, now: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      await this.getRow(runner, id);
      if (!active) {
        const blocking = await runner.query(
          `SELECT TOP (1) 1 AS bloquea
           FROM org.asignacion_funcion_institucional WITH (UPDLOCK, HOLDLOCK)
           WHERE funcion_institucional_id = @0
             AND (vigente_hasta IS NULL OR vigente_hasta > @1);`,
          [id, now],
        );
        if (blocking[0]) {
          throw new organizacion_errors_1.OrganizacionError(
            'ORGANIZACION_INACTIVACION_BLOQUEADA',
            'La Función tiene asignaciones activas o futuras.',
            409,
            { funcionId: id },
          );
        }
      }
      const rows = await runner.query(
        `UPDATE org.funcion_institucional SET estado = @1
         OUTPUT inserted.funcion_institucional_id AS funcionId, inserted.codigo,
                inserted.nombre, inserted.descripcion, inserted.estado,
                inserted.row_version AS rowVersion
         WHERE funcion_institucional_id = @0 AND row_version = @2;`,
        [id, active ? 'ACTIVA' : 'INACTIVA', version],
      );
      const updated = await assertVersionedResult(
        runner,
        rows,
        'org.funcion_institucional',
        'funcion_institucional_id',
        id,
        'ORGANIZACION_FUNCION_NO_ENCONTRADA',
      );
      await audit(
        runner,
        actor,
        active ? 'ACTIVAR_FUNCION_INSTITUCIONAL' : 'INACTIVAR_FUNCION_INSTITUCIONAL',
        'FuncionInstitucional',
        id,
      );
      return mapFuncion(updated);
    });
  }
  async get(id: any) {
    const row = await this.database
      .repository(organizacion_orm_entities_1.FuncionInstitucionalOrmEntity)
      .findOneBy({ funcionInstitucionalId: id });
    if (!row) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_FUNCION_NO_ENCONTRADA',
        'La Función no existe.',
        404,
      );
    }
    return mapFuncionEntity(row);
  }
  async list(pageNumber: any, pageSize: any, search: any) {
    const repository = this.database.repository(
      organizacion_orm_entities_1.FuncionInstitucionalOrmEntity,
    );
    const [rows, total] = await repository.findAndCount({
      where: search
        ? [
            { codigo: (0, typeorm_1.Like)(`%${search}%`) },
            { nombre: (0, typeorm_1.Like)(`%${search}%`) },
          ]
        : {},
      order: { nombre: 'ASC', funcionInstitucionalId: 'ASC' },
      skip: (pageNumber - 1) * pageSize,
      take: pageSize,
    });
    return page({ rows: rows.map(mapFuncionEntity), total }, pageNumber, pageSize);
  }
  async getRow(runner: any, id: any) {
    const rows = await runner.query(`${this.select} WHERE funcion_institucional_id = @0;`, [id]);
    if (!rows[0]) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_FUNCION_NO_ENCONTRADA',
        'La Función no existe.',
        404,
      );
    }
    return rows[0];
  }
}
