import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../../infrastructure/database/database.service';

@Injectable()
export class InventarioCatalogoRepository {
  constructor(private readonly database: DatabaseService) {}

  tipos() {
    return this.database.query(`SELECT tipo_elemento_tecnologico_id AS tipoId, codigo, nombre
      FROM inv.tipo_elemento_tecnologico WHERE estado = 'ACTIVO' ORDER BY nombre;`);
  }

  marcas() {
    return this.database.query(`SELECT marca_id AS marcaId, nombre FROM inv.marca
      WHERE estado = 'ACTIVO' ORDER BY nombre;`);
  }

  modelos(tipoId?: number, marcaId?: number) {
    return this.database.query(
      `SELECT modelo_tecnologico_id AS modeloId,
      tipo_elemento_tecnologico_id AS tipoId, marca_id AS marcaId, denominacion
      FROM inv.modelo_tecnologico WHERE estado = 'ACTIVO'
      AND (@0 IS NULL OR tipo_elemento_tecnologico_id = @0)
      AND (@1 IS NULL OR marca_id = @1) ORDER BY denominacion;`,
      [tipoId ?? null, marcaId ?? null],
    );
  }

  async configuracion(tipoId: number) {
    return this.database.query(
      `SELECT tec.caracteristica_tecnica_id AS caracteristicaId,
      c.codigo, c.nombre, c.tipo_valor AS tipoValor, c.unidad_medida_id AS unidadMedidaId,
      um.codigo AS unidadMedidaCodigo, um.nombre AS unidadMedidaNombre,
      tec.es_obligatoria AS esObligatoria, tec.orden,
      oc.opcion_caracteristica_id AS opcionId, oc.codigo AS opcionCodigo, oc.nombre AS opcionNombre
      FROM inv.tipo_elemento_caracteristica tec
      INNER JOIN inv.caracteristica_tecnica c ON c.caracteristica_tecnica_id = tec.caracteristica_tecnica_id
      LEFT JOIN inv.unidad_medida um ON um.unidad_medida_id = c.unidad_medida_id
      LEFT JOIN inv.opcion_caracteristica oc ON oc.caracteristica_tecnica_id = c.caracteristica_tecnica_id
        AND oc.estado = 'ACTIVO'
      WHERE tec.tipo_elemento_tecnologico_id = @0 AND tec.estado = 'ACTIVO' AND c.estado = 'ACTIVO'
      ORDER BY tec.orden, c.nombre, oc.nombre;`,
      [tipoId],
    );
  }

  async configurationForType(runner: QueryRunner, tipoId: number) {
    return runner.query(
      `SELECT tec.caracteristica_tecnica_id AS caracteristicaId,
      c.tipo_valor AS tipoValor, tec.es_obligatoria AS esObligatoria, c.estado AS caracteristicaEstado,
      tec.estado AS configuracionEstado
      FROM inv.tipo_elemento_caracteristica tec
      INNER JOIN inv.caracteristica_tecnica c ON c.caracteristica_tecnica_id = tec.caracteristica_tecnica_id
      WHERE tec.tipo_elemento_tecnologico_id = @0;`,
      [tipoId],
    ) as Promise<Array<Record<string, unknown>>>;
  }

  async assertReferences(
    runner: QueryRunner,
    tipoId: number,
    marcaId: number | null,
    modeloId: number | null,
  ) {
    const tipos = await runner.query(
      `SELECT estado FROM inv.tipo_elemento_tecnologico WHERE tipo_elemento_tecnologico_id = @0;`,
      [tipoId],
    );
    if (!tipos[0] || tipos[0].estado !== 'ACTIVO') return 'TIPO';
    if (marcaId !== null) {
      const marcas = await runner.query(`SELECT estado FROM inv.marca WHERE marca_id = @0;`, [
        marcaId,
      ]);
      if (!marcas[0] || marcas[0].estado !== 'ACTIVO') return 'MARCA';
    }
    if (modeloId !== null) {
      if (marcaId === null) return 'MODELO_SIN_MARCA';
      const modelos = await runner.query(
        `SELECT estado FROM inv.modelo_tecnologico
        WHERE modelo_tecnologico_id = @0 AND tipo_elemento_tecnologico_id = @1 AND marca_id = @2;`,
        [modeloId, tipoId, marcaId],
      );
      if (!modelos[0] || modelos[0].estado !== 'ACTIVO') return 'MODELO';
    }
    return null;
  }
}
