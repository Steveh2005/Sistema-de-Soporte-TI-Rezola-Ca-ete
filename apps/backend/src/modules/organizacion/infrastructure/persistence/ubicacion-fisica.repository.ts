/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@nestjs/common';
import * as typeorm_1 from 'typeorm';
import { DatabaseService } from '../../../../infrastructure/database/database.service';
import * as organizacion_errors_1 from '../../domain/organizacion.errors';
import * as organizacion_orm_entities_1 from '../orm/organizacion.orm-entities';
import type { UbicacionFisicaRepository } from '../../domain/repositories/organizacion.repositories';
import {
  page,
  mapUbicacion,
  mapUbicacionEntity,
  hierarchyLock,
  audit,
  assertVersionedResult,
} from './shared/persistence.helpers';

@Injectable()
export class TypeOrmUbicacionFisicaRepository implements UbicacionFisicaRepository {
  database: DatabaseService;
  select = `SELECT ubicacion_fisica_id AS ubicacionId,
    ubicacion_padre_id AS ubicacionPadreId, nombre,
    tipo_ubicacion AS tipoUbicacion, estado, observaciones, row_version AS rowVersion
    FROM org.ubicacion_fisica`;
  constructor(database: DatabaseService) {
    this.database = database;
  }
  async create(input: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      await hierarchyLock(runner, 'REZOLA_ORG_UBICACIONES_JERARQUIA');
      if (input.ubicacionPadreId !== null) await this.assertExists(runner, input.ubicacionPadreId);
      const rows = await runner.query(
        `INSERT INTO org.ubicacion_fisica
         (ubicacion_padre_id, nombre, tipo_ubicacion, estado, observaciones)
         OUTPUT inserted.ubicacion_fisica_id AS ubicacionId,
                inserted.ubicacion_padre_id AS ubicacionPadreId,
                inserted.nombre, inserted.tipo_ubicacion AS tipoUbicacion,
                inserted.estado, inserted.observaciones, inserted.row_version AS rowVersion
         VALUES (@0, @1, @2, 'ACTIVA', @3);`,
        [input.ubicacionPadreId, input.nombre, input.tipoUbicacion, input.observaciones],
      );
      await audit(runner, actor, 'CREAR_UBICACION_FISICA', 'UbicacionFisica', rows[0].ubicacionId);
      return mapUbicacion(rows[0]);
    });
  }
  async update(id: any, input: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      const current = await this.getRow(runner, id);
      const rows = await runner.query(
        `UPDATE org.ubicacion_fisica
         SET nombre = @1, tipo_ubicacion = @2, observaciones = @3
         OUTPUT inserted.ubicacion_fisica_id AS ubicacionId,
                inserted.ubicacion_padre_id AS ubicacionPadreId,
                inserted.nombre, inserted.tipo_ubicacion AS tipoUbicacion,
                inserted.estado, inserted.observaciones, inserted.row_version AS rowVersion
         WHERE ubicacion_fisica_id = @0 AND row_version = @4;`,
        [
          id,
          input.nombre ?? current.nombre,
          input.tipoUbicacion ?? current.tipoUbicacion,
          input.observaciones === undefined ? current.observaciones : input.observaciones,
          input.version,
        ],
      );
      const updated = await assertVersionedResult(
        runner,
        rows,
        'org.ubicacion_fisica',
        'ubicacion_fisica_id',
        id,
        'ORGANIZACION_UBICACION_NO_ENCONTRADA',
      );
      await audit(runner, actor, 'ACTUALIZAR_UBICACION_FISICA', 'UbicacionFisica', id);
      return mapUbicacion(updated);
    });
  }
  async changeParent(id: any, parentId: any, version: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      await hierarchyLock(runner, 'REZOLA_ORG_UBICACIONES_JERARQUIA');
      await this.assertExists(runner, id);
      if (parentId === id) {
        throw new organizacion_errors_1.OrganizacionError(
          'ORGANIZACION_JERARQUIA_CICLO',
          'Una Ubicación no puede ser su propio padre.',
          409,
        );
      }
      if (parentId !== null) {
        await this.assertExists(runner, parentId);
        const cycle = await runner.query(
          `WITH ancestros AS
           (
             SELECT ubicacion_fisica_id, ubicacion_padre_id
             FROM org.ubicacion_fisica WHERE ubicacion_fisica_id = @0
             UNION ALL
             SELECT u.ubicacion_fisica_id, u.ubicacion_padre_id
             FROM org.ubicacion_fisica u
             INNER JOIN ancestros a ON a.ubicacion_padre_id = u.ubicacion_fisica_id
           )
           SELECT TOP (1) 1 AS ciclo FROM ancestros WHERE ubicacion_fisica_id = @1
           OPTION (MAXRECURSION 32767);`,
          [parentId, id],
        );
        if (cycle[0]) {
          throw new organizacion_errors_1.OrganizacionError(
            'ORGANIZACION_JERARQUIA_CICLO',
            'El cambio produciría un ciclo en la jerarquía.',
            409,
          );
        }
      }
      const rows = await runner.query(
        `UPDATE org.ubicacion_fisica SET ubicacion_padre_id = @1
         OUTPUT inserted.ubicacion_fisica_id AS ubicacionId,
                inserted.ubicacion_padre_id AS ubicacionPadreId,
                inserted.nombre, inserted.tipo_ubicacion AS tipoUbicacion,
                inserted.estado, inserted.observaciones, inserted.row_version AS rowVersion
         WHERE ubicacion_fisica_id = @0 AND row_version = @2;`,
        [id, parentId, version],
      );
      const updated = await assertVersionedResult(
        runner,
        rows,
        'org.ubicacion_fisica',
        'ubicacion_fisica_id',
        id,
        'ORGANIZACION_UBICACION_NO_ENCONTRADA',
      );
      await audit(runner, actor, 'CAMBIAR_PADRE_UBICACION', 'UbicacionFisica', id);
      return mapUbicacion(updated);
    });
  }
  async setActive(id: any, active: any, version: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      await hierarchyLock(runner, 'REZOLA_ORG_UBICACIONES_JERARQUIA');
      await this.assertExists(runner, id);
      if (!active) {
        const blocking = await runner.query(
          `SELECT TOP (1) 1 AS bloquea
           FROM org.ubicacion_fisica WITH (UPDLOCK, HOLDLOCK)
           WHERE ubicacion_padre_id = @0 AND estado = 'ACTIVA';`,
          [id],
        );
        if (blocking[0]) {
          throw new organizacion_errors_1.OrganizacionError(
            'ORGANIZACION_INACTIVACION_BLOQUEADA',
            'La Ubicación tiene hijas activas.',
            409,
            { ubicacionId: id },
          );
        }
      }
      const rows = await runner.query(
        `UPDATE org.ubicacion_fisica SET estado = @1
         OUTPUT inserted.ubicacion_fisica_id AS ubicacionId,
                inserted.ubicacion_padre_id AS ubicacionPadreId,
                inserted.nombre, inserted.tipo_ubicacion AS tipoUbicacion,
                inserted.estado, inserted.observaciones, inserted.row_version AS rowVersion
         WHERE ubicacion_fisica_id = @0 AND row_version = @2;`,
        [id, active ? 'ACTIVA' : 'INACTIVA', version],
      );
      const updated = await assertVersionedResult(
        runner,
        rows,
        'org.ubicacion_fisica',
        'ubicacion_fisica_id',
        id,
        'ORGANIZACION_UBICACION_NO_ENCONTRADA',
      );
      await audit(
        runner,
        actor,
        active ? 'ACTIVAR_UBICACION' : 'INACTIVAR_UBICACION',
        'UbicacionFisica',
        id,
      );
      return mapUbicacion(updated);
    });
  }
  async get(id: any) {
    const row = await this.database
      .repository(organizacion_orm_entities_1.UbicacionFisicaOrmEntity)
      .findOneBy({ ubicacionFisicaId: id });
    if (!row) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_UBICACION_NO_ENCONTRADA',
        'La Ubicación no existe.',
        404,
      );
    }
    return mapUbicacionEntity(row);
  }
  async list(pageNumber: any, pageSize: any, search: any) {
    const [rows, total] = await this.database
      .repository(organizacion_orm_entities_1.UbicacionFisicaOrmEntity)
      .findAndCount({
        where: search ? { nombre: (0, typeorm_1.Like)(`%${search}%`) } : {},
        order: { nombre: 'ASC', ubicacionFisicaId: 'ASC' },
        skip: (pageNumber - 1) * pageSize,
        take: pageSize,
      });
    return page({ rows: rows.map(mapUbicacionEntity), total }, pageNumber, pageSize);
  }
  async tree() {
    const rows = await this.database
      .repository(organizacion_orm_entities_1.UbicacionFisicaOrmEntity)
      .find({ order: { nombre: 'ASC' } });
    return rows.map(mapUbicacionEntity);
  }
  async assertExists(runner: any, id: any) {
    const rows = await runner.query(
      `SELECT 1 AS existe FROM org.ubicacion_fisica WITH (UPDLOCK, HOLDLOCK)
       WHERE ubicacion_fisica_id = @0;`,
      [id],
    );
    if (!rows[0]) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_UBICACION_NO_ENCONTRADA',
        'La Ubicación no existe.',
        404,
      );
    }
  }
  async getRow(runner: any, id: any) {
    const rows = await runner.query(`${this.select} WHERE ubicacion_fisica_id = @0;`, [id]);
    if (!rows[0]) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_UBICACION_NO_ENCONTRADA',
        'La Ubicación no existe.',
        404,
      );
    }
    return rows[0];
  }
}
