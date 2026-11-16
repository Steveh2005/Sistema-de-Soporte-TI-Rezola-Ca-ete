import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../../infrastructure/database/database.service';

@Injectable()
export class BienRepository {
  constructor(private readonly database: DatabaseService) {}

  list(page: number, pageSize: number, search?: string) {
    return this.database.query(
      `WITH bienes AS (
      SELECT b.bien_tecnologico_id AS bienId, b.descripcion_institucional AS descripcionInstitucional,
        b.condicion, b.estado_tecnico AS estadoTecnico, b.estado_patrimonial AS estadoPatrimonial,
        b.estado_validacion AS estadoValidacion, t.nombre AS tipoNombre, m.nombre AS marcaNombre,
          COALESCE(b.modelo_manual, mt.denominacion) AS modeloDenominacion,
          patrimonial.valor AS codigoPatrimonial, b.row_version AS rowVersion
      FROM inv.bien_tecnologico b
      INNER JOIN inv.tipo_elemento_tecnologico t ON t.tipo_elemento_tecnologico_id = b.tipo_elemento_tecnologico_id
      LEFT JOIN inv.marca m ON m.marca_id = b.marca_id
        LEFT JOIN inv.modelo_tecnologico mt ON mt.modelo_tecnologico_id = b.modelo_tecnologico_id
        OUTER APPLY (
          SELECT TOP 1 identificador.valor
          FROM inv.identificador_bien identificador
          INNER JOIN inv.tipo_identificador_bien tipoIdentificador
            ON tipoIdentificador.tipo_identificador_bien_id=identificador.tipo_identificador_bien_id
          WHERE identificador.bien_tecnologico_id=b.bien_tecnologico_id
            AND identificador.vigente_hasta IS NULL
            AND tipoIdentificador.codigo LIKE '%PATRIMONIAL%'
          ORDER BY identificador.vigente_desde DESC
        ) patrimonial
        WHERE @0 IS NULL
          OR b.descripcion_institucional LIKE '%' + @0 + '%'
          OR t.nombre LIKE '%' + @0 + '%'
          OR patrimonial.valor LIKE '%' + @0 + '%'
    ) SELECT *, COUNT(*) OVER() AS total FROM bienes ORDER BY bienId OFFSET @1 ROWS FETCH NEXT @2 ROWS ONLY;`,
      [search?.trim() || null, (page - 1) * pageSize, pageSize],
    );
  }

  detail(id: number, runner?: QueryRunner) {
    const sql = `SELECT b.bien_tecnologico_id AS bienId, b.tipo_elemento_tecnologico_id AS tipoId,
      b.marca_id AS marcaId, b.modelo_tecnologico_id AS modeloId, b.modelo_manual AS modeloManual, b.descripcion_institucional AS descripcionInstitucional,
      b.color, b.fecha_adquisicion AS fechaAdquisicion, b.condicion, b.estado_tecnico AS estadoTecnico,
      b.estado_patrimonial AS estadoPatrimonial, b.estado_validacion AS estadoValidacion, b.observaciones,
      b.row_version AS rowVersion, t.nombre AS tipoNombre, m.nombre AS marcaNombre, COALESCE(b.modelo_manual, mt.denominacion) AS modeloDenominacion
      FROM inv.bien_tecnologico b INNER JOIN inv.tipo_elemento_tecnologico t ON t.tipo_elemento_tecnologico_id=b.tipo_elemento_tecnologico_id
      LEFT JOIN inv.marca m ON m.marca_id=b.marca_id LEFT JOIN inv.modelo_tecnologico mt ON mt.modelo_tecnologico_id=b.modelo_tecnologico_id
      WHERE b.bien_tecnologico_id=@0;`;
    return runner ? runner.query(sql, [id]) : this.database.query(sql, [id]);
  }

  values(runner: QueryRunner, bienId: number) {
    return runner.query(
      `SELECT valor_caracteristica_bien_id AS valorId, caracteristica_tecnica_id AS caracteristicaId,
      valor_texto AS valorTexto, valor_entero AS valorEntero, valor_decimal AS valorDecimal,
      valor_booleano AS valorBooleano, valor_fecha AS valorFecha, opcion_caracteristica_id AS opcionId,
      row_version AS rowVersion FROM inv.valor_caracteristica_bien WHERE bien_tecnologico_id=@0;`,
      [bienId],
    );
  }

  create(runner: QueryRunner, input: Record<string, unknown>) {
    return runner.query(
      `INSERT INTO inv.bien_tecnologico(tipo_elemento_tecnologico_id, marca_id, modelo_tecnologico_id,
      descripcion_institucional, modelo_manual, color, fecha_adquisicion, condicion, estado_tecnico, estado_patrimonial, estado_validacion, observaciones)
      OUTPUT inserted.bien_tecnologico_id AS bienId, inserted.row_version AS rowVersion
      VALUES (@0,@1,@2,@3,@4,@5,@6,@7,@8,@9,@10,@11);`,
      [
        input.tipoId,
        input.marcaId,
        input.modeloId,
        input.descripcionInstitucional,
        input.modeloManual,
        input.color,
        input.fechaAdquisicion,
        input.condicion,
        input.estadoTecnico,
        input.estadoPatrimonial,
        input.estadoValidacion,
        input.observaciones,
      ],
    );
  }

  update(runner: QueryRunner, id: number, input: Record<string, unknown>, version: Buffer) {
    return runner.query(
      `UPDATE inv.bien_tecnologico SET tipo_elemento_tecnologico_id=@1, marca_id=@2, modelo_tecnologico_id=@3,
      descripcion_institucional=@4, modelo_manual=@5, color=@6, fecha_adquisicion=@7, condicion=@8, estado_tecnico=@9,
      estado_patrimonial=@10, estado_validacion=@11, observaciones=@12
      OUTPUT inserted.bien_tecnologico_id AS bienId, inserted.row_version AS rowVersion
      WHERE bien_tecnologico_id=@0 AND row_version=@13;`,
      [
        id,
        input.tipoId,
        input.marcaId,
        input.modeloId,
        input.descripcionInstitucional,
        input.modeloManual,
        input.color,
        input.fechaAdquisicion,
        input.condicion,
        input.estadoTecnico,
        input.estadoPatrimonial,
        input.estadoValidacion,
        input.observaciones,
        version,
      ],
    );
  }

  insertValue(
    runner: QueryRunner,
    bienId: number,
    caracteristicaId: number,
    value: Record<string, unknown>,
  ) {
    return runner.query(
      `INSERT INTO inv.valor_caracteristica_bien(bien_tecnologico_id, caracteristica_tecnica_id, valor_texto, valor_entero, valor_decimal, valor_booleano, valor_fecha, opcion_caracteristica_id)
      OUTPUT inserted.valor_caracteristica_bien_id AS valorId, inserted.row_version AS rowVersion
      VALUES (@0,@1,@2,@3,@4,@5,@6,@7);`,
      [
        bienId,
        caracteristicaId,
        value.texto ?? null,
        value.entero ?? null,
        value.decimal ?? null,
        value.booleano ?? null,
        value.fecha ?? null,
        value.opcionId ?? null,
      ],
    );
  }

  updateValue(runner: QueryRunner, id: number, value: Record<string, unknown>, version: Buffer) {
    return runner.query(
      `UPDATE inv.valor_caracteristica_bien SET valor_texto=@1, valor_entero=@2, valor_decimal=@3,
      valor_booleano=@4, valor_fecha=@5, opcion_caracteristica_id=@6 OUTPUT inserted.row_version AS rowVersion
      WHERE valor_caracteristica_bien_id=@0 AND row_version=@7;`,
      [
        id,
        value.texto ?? null,
        value.entero ?? null,
        value.decimal ?? null,
        value.booleano ?? null,
        value.fecha ?? null,
        value.opcionId ?? null,
        version,
      ],
    );
  }
}
