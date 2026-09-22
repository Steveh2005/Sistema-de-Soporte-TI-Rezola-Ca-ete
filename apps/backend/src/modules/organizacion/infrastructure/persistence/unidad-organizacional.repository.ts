/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@nestjs/common';
import * as typeorm_1 from 'typeorm';
import { DatabaseService } from '../../../../infrastructure/database/database.service';
import * as organizacion_errors_1 from '../../domain/organizacion.errors';
import * as organizacion_orm_entities_1 from '../orm/organizacion.orm-entities';
import type { UnidadOrganizacionalRepository } from '../../domain/repositories/organizacion.repositories';
import {
  page,
  mapUnidad,
  mapUnidadEntity,
  isUniqueViolation,
  hierarchyLock,
  audit,
  assertVersionedResult,
} from './shared/persistence.helpers';

@Injectable()
export class TypeOrmUnidadOrganizacionalRepository implements UnidadOrganizacionalRepository {
  database: DatabaseService;
  select = `SELECT
    unidad_organizacional_id AS unidadId, unidad_padre_id AS unidadPadreId,
    nombre_oficial AS nombreOficial, tipo_unidad AS tipoUnidad,
    criticidad_configurada AS criticidadConfigurada, estado, observaciones,
    row_version AS rowVersion
    FROM org.unidad_organizacional`;
  constructor(database: DatabaseService) {
    this.database = database;
  }
  async create(input: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      await hierarchyLock(runner, 'REZOLA_ORG_UNIDADES_JERARQUIA');
      if (input.unidadPadreId !== null) await this.assertExists(runner, input.unidadPadreId);
      const rows = await runner.query(
        `INSERT INTO org.unidad_organizacional
         (unidad_padre_id, nombre_oficial, tipo_unidad, criticidad_configurada, estado, observaciones)
         OUTPUT inserted.unidad_organizacional_id AS unidadId,
                inserted.unidad_padre_id AS unidadPadreId,
                inserted.nombre_oficial AS nombreOficial, inserted.tipo_unidad AS tipoUnidad,
                inserted.criticidad_configurada AS criticidadConfigurada,
                inserted.estado, inserted.observaciones, inserted.row_version AS rowVersion
         VALUES (@0, @1, @2, @3, 'ACTIVA', @4);`,
        [
          input.unidadPadreId,
          input.nombreOficial,
          input.tipoUnidad,
          input.criticidadConfigurada,
          input.observaciones,
        ],
      );
      await audit(
        runner,
        actor,
        'CREAR_UNIDAD_ORGANIZACIONAL',
        'UnidadOrganizacional',
        rows[0].unidadId,
      );
      return mapUnidad(rows[0]);
    });
  }
  async update(id: any, input: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      const current = await this.getRow(runner, id);
      const rows = await runner.query(
        `UPDATE org.unidad_organizacional
         SET nombre_oficial = @1, tipo_unidad = @2,
             criticidad_configurada = @3, observaciones = @4
         OUTPUT inserted.unidad_organizacional_id AS unidadId,
                inserted.unidad_padre_id AS unidadPadreId,
                inserted.nombre_oficial AS nombreOficial, inserted.tipo_unidad AS tipoUnidad,
                inserted.criticidad_configurada AS criticidadConfigurada,
                inserted.estado, inserted.observaciones, inserted.row_version AS rowVersion
         WHERE unidad_organizacional_id = @0 AND row_version = @5;`,
        [
          id,
          input.nombreOficial ?? current.nombreOficial,
          input.tipoUnidad === undefined ? current.tipoUnidad : input.tipoUnidad,
          input.criticidadConfigurada === undefined
            ? current.criticidadConfigurada
            : input.criticidadConfigurada,
          input.observaciones === undefined ? current.observaciones : input.observaciones,
          input.version,
        ],
      );
      const updated = await assertVersionedResult(
        runner,
        rows,
        'org.unidad_organizacional',
        'unidad_organizacional_id',
        id,
        'ORGANIZACION_UNIDAD_NO_ENCONTRADA',
      );
      await audit(runner, actor, 'ACTUALIZAR_UNIDAD_ORGANIZACIONAL', 'UnidadOrganizacional', id);
      return mapUnidad(updated);
    });
  }
  async changeParent(id: any, parentId: any, version: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      await hierarchyLock(runner, 'REZOLA_ORG_UNIDADES_JERARQUIA');
      await this.assertExists(runner, id);
      if (parentId === id) {
        throw new organizacion_errors_1.OrganizacionError(
          'ORGANIZACION_JERARQUIA_CICLO',
          'Una Unidad no puede ser su propio padre.',
          409,
        );
      }
      if (parentId !== null) {
        await this.assertExists(runner, parentId);
        const cycle = await runner.query(
          `WITH ancestros AS
           (
             SELECT unidad_organizacional_id, unidad_padre_id
             FROM org.unidad_organizacional WHERE unidad_organizacional_id = @0
             UNION ALL
             SELECT u.unidad_organizacional_id, u.unidad_padre_id
             FROM org.unidad_organizacional u
             INNER JOIN ancestros a ON a.unidad_padre_id = u.unidad_organizacional_id
           )
           SELECT TOP (1) 1 AS ciclo FROM ancestros WHERE unidad_organizacional_id = @1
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
        `UPDATE org.unidad_organizacional SET unidad_padre_id = @1
         OUTPUT inserted.unidad_organizacional_id AS unidadId,
                inserted.unidad_padre_id AS unidadPadreId,
                inserted.nombre_oficial AS nombreOficial, inserted.tipo_unidad AS tipoUnidad,
                inserted.criticidad_configurada AS criticidadConfigurada,
                inserted.estado, inserted.observaciones, inserted.row_version AS rowVersion
         WHERE unidad_organizacional_id = @0 AND row_version = @2;`,
        [id, parentId, version],
      );
      const updated = await assertVersionedResult(
        runner,
        rows,
        'org.unidad_organizacional',
        'unidad_organizacional_id',
        id,
        'ORGANIZACION_UNIDAD_NO_ENCONTRADA',
      );
      await audit(runner, actor, 'CAMBIAR_PADRE_UNIDAD', 'UnidadOrganizacional', id);
      return mapUnidad(updated);
    });
  }
  async setActive(id: any, active: any, version: any, now: any, actor: any) {
    return this.database.transaction(async (runner: any) => {
      await hierarchyLock(runner, 'REZOLA_ORG_UNIDADES_JERARQUIA');
      await this.assertExists(runner, id);
      if (!active) {
        const blocking = await runner.query(
          `SELECT TOP (1) 1 AS bloquea
           FROM org.unidad_organizacional WITH (UPDLOCK, HOLDLOCK)
           WHERE unidad_padre_id = @0 AND estado = 'ACTIVA'
           UNION ALL
           SELECT TOP (1) 1 AS bloquea
           FROM org.asignacion_organizacional_persona WITH (UPDLOCK, HOLDLOCK)
           WHERE unidad_organizacional_id = @0
             AND (vigente_hasta IS NULL OR vigente_hasta > @1);`,
          [id, now],
        );
        if (blocking[0]) {
          throw new organizacion_errors_1.OrganizacionError(
            'ORGANIZACION_INACTIVACION_BLOQUEADA',
            'La Unidad tiene dependencias activas o futuras.',
            409,
            { unidadId: id },
          );
        }
      }
      const rows = await runner.query(
        `UPDATE org.unidad_organizacional SET estado = @1
         OUTPUT inserted.unidad_organizacional_id AS unidadId,
                inserted.unidad_padre_id AS unidadPadreId,
                inserted.nombre_oficial AS nombreOficial, inserted.tipo_unidad AS tipoUnidad,
                inserted.criticidad_configurada AS criticidadConfigurada,
                inserted.estado, inserted.observaciones, inserted.row_version AS rowVersion
         WHERE unidad_organizacional_id = @0 AND row_version = @2;`,
        [id, active ? 'ACTIVA' : 'INACTIVA', version],
      );
      const updated = await assertVersionedResult(
        runner,
        rows,
        'org.unidad_organizacional',
        'unidad_organizacional_id',
        id,
        'ORGANIZACION_UNIDAD_NO_ENCONTRADA',
      );
      await audit(
        runner,
        actor,
        active ? 'ACTIVAR_UNIDAD' : 'INACTIVAR_UNIDAD',
        'UnidadOrganizacional',
        id,
      );
      return mapUnidad(updated);
    });
  }
  async addAlias(id: any, value: any, actor: any) {
    try {
      return await this.database.transaction(async (runner: any) => {
        await this.assertExists(runner, id);
        const repository = runner.manager.getRepository(
          organizacion_orm_entities_1.AliasUnidadOrganizacionalOrmEntity,
        );
        const row = await repository.save(
          repository.create({ unidadOrganizacionalId: id, alias: value }),
        );
        await audit(runner, actor, 'REGISTRAR_ALIAS_UNIDAD', 'UnidadOrganizacional', id);
        return {
          aliasId: row.aliasUnidadOrganizacionalId,
          unidadId: row.unidadOrganizacionalId,
          alias: row.alias,
        };
      });
    } catch (error: any) {
      if (isUniqueViolation(error, 'uq_alias_unidad_organizacional_unidad_alias')) {
        throw new organizacion_errors_1.OrganizacionError(
          'ORGANIZACION_ALIAS_DUPLICADO',
          'El alias ya está registrado para la Unidad.',
          409,
          { unidadId: id },
        );
      }
      throw error;
    }
  }
  async aliases(id: any, search: any) {
    const units = this.database.repository(
      organizacion_orm_entities_1.UnidadOrganizacionalOrmEntity,
    );
    if ((await units.countBy({ unidadOrganizacionalId: id })) === 0) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_UNIDAD_NO_ENCONTRADA',
        'La Unidad no existe.',
        404,
      );
    }
    const rows = await this.database
      .repository(organizacion_orm_entities_1.AliasUnidadOrganizacionalOrmEntity)
      .find({
        where: {
          unidadOrganizacionalId: id,
          ...(search ? { alias: (0, typeorm_1.Like)(`%${search}%`) } : {}),
        },
        order: { alias: 'ASC' },
      });
    return rows.map((row: any) => ({
      aliasId: row.aliasUnidadOrganizacionalId,
      unidadId: row.unidadOrganizacionalId,
      alias: row.alias,
    }));
  }
  async get(id: any) {
    const row = await this.database
      .repository(organizacion_orm_entities_1.UnidadOrganizacionalOrmEntity)
      .findOneBy({ unidadOrganizacionalId: id });
    if (!row) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_UNIDAD_NO_ENCONTRADA',
        'La Unidad no existe.',
        404,
      );
    }
    return mapUnidadEntity(row);
  }
  async list(pageNumber: any, pageSize: any, search: any) {
    const query = this.database
      .repository(organizacion_orm_entities_1.UnidadOrganizacionalOrmEntity)
      .createQueryBuilder('unidad')
      .orderBy('unidad.nombreOficial', 'ASC')
      .addOrderBy('unidad.unidadOrganizacionalId', 'ASC')
      .skip((pageNumber - 1) * pageSize)
      .take(pageSize);
    if (search) {
      query.where(
        `(unidad.nombre_oficial LIKE :search OR EXISTS (
          SELECT 1 FROM org.alias_unidad_organizacional alias
          WHERE alias.unidad_organizacional_id = unidad.unidad_organizacional_id
            AND alias.alias LIKE :search))`,
        { search: `%${search}%` },
      );
    }
    const [rows, total] = await query.getManyAndCount();
    return page({ rows: rows.map(mapUnidadEntity), total }, pageNumber, pageSize);
  }
  async tree() {
    const rows = await this.database
      .repository(organizacion_orm_entities_1.UnidadOrganizacionalOrmEntity)
      .find({ order: { nombreOficial: 'ASC' } });
    return rows.map(mapUnidadEntity);
  }
  async assertExists(runner: any, id: any) {
    const rows = await runner.query(
      `SELECT 1 AS existe FROM org.unidad_organizacional WITH (UPDLOCK, HOLDLOCK)
       WHERE unidad_organizacional_id = @0;`,
      [id],
    );
    if (!rows[0]) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_UNIDAD_NO_ENCONTRADA',
        'La Unidad no existe.',
        404,
      );
    }
  }
  async getRow(runner: any, id: any) {
    const rows = await runner.query(`${this.select} WHERE unidad_organizacional_id = @0;`, [id]);
    if (!rows[0]) {
      throw new organizacion_errors_1.OrganizacionError(
        'ORGANIZACION_UNIDAD_NO_ENCONTRADA',
        'La Unidad no existe.',
        404,
      );
    }
    return rows[0];
  }
}
