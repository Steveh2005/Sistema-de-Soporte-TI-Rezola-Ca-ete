import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { decodeVersion, encodeVersion } from '../../inventario/domain/inventario.values';
import { StockError } from '../domain/stock.errors';

type Input = {
  tipoId: number;
  marcaId?: number | null;
  modeloId?: number | null;
  modeloManual?: string | null | undefined;
  denominacion: string;
  color?: string | null | undefined;
  modalidad: string;
  estado?: string;
  observaciones?: string | null;
};
type UpdateInput = {
  version: string;
  tipoId?: number;
  marcaId?: number | null;
  modeloId?: number | null;
  modeloManual?: string | null;
  denominacion?: string;
  color?: string | null;
  modalidad?: string;
  estado?: string;
  observaciones?: string | null;
};

@Injectable()
export class ComponentesService {
  constructor(private readonly database: DatabaseService) {}

  async listar(page: number, pageSize: number, search?: string, tipoId?: number) {
    const rows = await this.database.query<Record<string, unknown>>(
      `${this.baseSelect()}
      WHERE (@0 IS NULL OR c.denominacion LIKE '%' + @0 + '%' OR t.nombre LIKE '%' + @0 + '%')
        AND (@1 IS NULL OR c.tipo_elemento_tecnologico_id=@1)
      ORDER BY c.denominacion, c.componente_accesorio_id
      OFFSET @2 ROWS FETCH NEXT @3 ROWS ONLY;`,
      [search?.trim() || null, tipoId ?? null, (page - 1) * pageSize, pageSize],
    );
    const total = await this.database.query<Record<string, unknown>>(
      `SELECT COUNT(*) AS total FROM stock.componente_accesorio c INNER JOIN inv.tipo_elemento_tecnologico t ON t.tipo_elemento_tecnologico_id=c.tipo_elemento_tecnologico_id WHERE (@0 IS NULL OR c.denominacion LIKE '%' + @0 + '%' OR t.nombre LIKE '%' + @0 + '%') AND (@1 IS NULL OR c.tipo_elemento_tecnologico_id=@1);`,
      [search?.trim() || null, tipoId ?? null],
    );
    const totalItems = Number(total[0]?.['total'] ?? 0);
    return {
      items: rows.map((row) => this.map(row)),
      pagination: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) },
    };
  }
  async obtener(id: number) {
    const row = (
      await this.database.query<Record<string, unknown>>(
        `${this.baseSelect()} WHERE c.componente_accesorio_id=@0;`,
        [id],
      )
    )[0];
    if (!row)
      throw new StockError(
        'STOCK_COMPONENTE_NO_ENCONTRADO',
        'El Componente o Accesorio no existe.',
        404,
      );
    return this.map(row);
  }
  crear(input: Input) {
    return this.database.transaction(async (runner) => {
      const value = await this.normalizeAndValidate(runner, input);
      const created = await runner.query(
        `INSERT INTO stock.componente_accesorio(tipo_elemento_tecnologico_id, marca_id, modelo_tecnologico_id, denominacion, modalidad, estado, observaciones) OUTPUT inserted.componente_accesorio_id AS componenteId VALUES (@0,@1,@2,@3,@4,@5,@6);`,
        [
          value.tipoId,
          value.marcaId,
          value.modeloId,
          value.denominacion,
          value.modalidad,
          value.estado,
          value.observaciones,
        ],
      );
      const componenteId = Number(created[0].componenteId);
      await this.guardarColor(runner, componenteId, value.color);
      return this.obtenerWithRunner(runner, componenteId);
    });
  }
  actualizar(id: number, input: UpdateInput) {
    return this.database.transaction(async (runner) => {
      const current = (await this.obtenerWithRunner(runner, id)) as Record<string, unknown>;
      const patch = input as Record<string, unknown>;
      const value = await this.normalizeAndValidate(runner, {
        tipoId: (patch['tipoId'] as number | undefined) ?? Number(current['tipoId']),
        marcaId:
          patch['marcaId'] === undefined
            ? (current['marcaId'] as number | null)
            : (patch['marcaId'] as number | null),
        modeloId:
          patch['modeloId'] === undefined
            ? (current['modeloId'] as number | null)
            : (patch['modeloId'] as number | null),
        modeloManual:
          patch['modeloManual'] === undefined
            ? undefined
            : (patch['modeloManual'] as string | null),
        denominacion:
          (patch['denominacion'] as string | undefined) ?? String(current['denominacion']),
        modalidad: (patch['modalidad'] as string | undefined) ?? String(current['modalidad']),
        estado: (patch['estado'] as string | undefined) ?? String(current['estado']),
        observaciones:
          patch['observaciones'] === undefined
            ? (current['observaciones'] as string | null)
            : (patch['observaciones'] as string | null),
        color: patch['color'] === undefined ? undefined : (patch['color'] as string | null),
      });
      const changed = await runner.query(
        `UPDATE stock.componente_accesorio SET tipo_elemento_tecnologico_id=@1, marca_id=@2, modelo_tecnologico_id=@3, denominacion=@4, modalidad=@5, estado=@6, observaciones=@7 WHERE componente_accesorio_id=@0 AND row_version=@8; SELECT @@ROWCOUNT AS changed;`,
        [
          id,
          value.tipoId,
          value.marcaId,
          value.modeloId,
          value.denominacion,
          value.modalidad,
          value.estado,
          value.observaciones,
          decodeVersion(input.version),
        ],
      );
      if (!Number(changed[1]?.[0]?.changed ?? changed[0]?.changed))
        throw new StockError(
          'STOCK_VERSION_CONFLICTO',
          'El Componente fue modificado por otra operación.',
          409,
        );
      if (patch['color'] !== undefined) await this.guardarColor(runner, id, value.color);
      return this.obtenerWithRunner(runner, id);
    });
  }
  private async obtenerWithRunner(runner: QueryRunner, id: number) {
    const row = (
      await runner.query(`${this.baseSelect()} WHERE c.componente_accesorio_id=@0;`, [id])
    )[0];
    if (!row)
      throw new StockError(
        'STOCK_COMPONENTE_NO_ENCONTRADO',
        'El Componente o Accesorio no existe.',
        404,
      );
    return this.map(row);
  }
  private async normalizeAndValidate(runner: QueryRunner, input: Input) {
    const value = {
      ...input,
      marcaId: input.marcaId ?? null,
      modeloId: input.modeloId ?? null,
      modeloManual: input.modeloManual?.trim() || null,
      denominacion: input.denominacion.trim(),
      estado: input.estado ?? 'ACTIVO',
      observaciones: input.observaciones?.trim() || null,
      color: input.color?.trim() || null,
    };
    if (!value.denominacion)
      throw new StockError('STOCK_SOLICITUD_INVALIDA', 'denominacion no puede estar vacía.', 400);
    if (value.modeloManual && !value.marcaId)
      throw new StockError(
        'STOCK_MODELO_REQUIERE_MARCA',
        'Seleccione una Marca antes de escribir el Modelo.',
        422,
      );
    if (value.modeloManual) {
      const existing = (
        await runner.query(
          'SELECT modelo_tecnologico_id AS modeloId FROM inv.modelo_tecnologico WHERE tipo_elemento_tecnologico_id=@0 AND marca_id=@1 AND denominacion=@2;',
          [value.tipoId, value.marcaId, value.modeloManual],
        )
      )[0] as { modeloId?: number } | undefined;
      if (existing?.modeloId) value.modeloId = existing.modeloId;
      else {
        const created = (
          await runner.query(
            "INSERT inv.modelo_tecnologico(tipo_elemento_tecnologico_id,marca_id,denominacion,estado) OUTPUT inserted.modelo_tecnologico_id AS modeloId VALUES(@0,@1,@2,'ACTIVO');",
            [value.tipoId, value.marcaId, value.modeloManual],
          )
        )[0] as { modeloId: number };
        value.modeloId = created.modeloId;
      }
    }
    const reference = await runner.query(
      `SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM inv.tipo_elemento_tecnologico WHERE tipo_elemento_tecnologico_id=@0 AND estado='ACTIVO') THEN 'TIPO' WHEN @1 IS NOT NULL AND NOT EXISTS(SELECT 1 FROM inv.marca WHERE marca_id=@1 AND estado='ACTIVO') THEN 'MARCA' WHEN @2 IS NOT NULL AND (@1 IS NULL OR NOT EXISTS(SELECT 1 FROM inv.modelo_tecnologico WHERE modelo_tecnologico_id=@2 AND tipo_elemento_tecnologico_id=@0 AND marca_id=@1 AND estado='ACTIVO')) THEN 'MODELO' END AS invalido;`,
      [value.tipoId, value.marcaId, value.modeloId],
    );
    if (reference[0]?.invalido)
      throw new StockError(
        'STOCK_CATALOGO_NO_UTILIZABLE',
        'El Tipo, Marca o Modelo no existe, está inactivo o no es coherente.',
        422,
        { catalogo: reference[0].invalido },
      );
    return value;
  }
  private async guardarColor(
    runner: QueryRunner,
    componenteId: number,
    color: string | null | undefined,
  ) {
    if (color === undefined || color === null) return;
    const characteristic = (
      await runner.query(
        "SELECT caracteristica_tecnica_id AS caracteristicaId FROM inv.caracteristica_tecnica WHERE codigo='COLOR' AND estado='ACTIVO';",
      )
    )[0] as { caracteristicaId?: number } | undefined;
    if (!characteristic?.caracteristicaId)
      throw new StockError(
        'STOCK_COLOR_NO_CONFIGURADO',
        'La caracteristica tecnica COLOR no esta configurada.',
        422,
      );
    const updated = await runner.query(
      'UPDATE stock.valor_caracteristica_componente SET valor_texto=@2, valor_entero=NULL, valor_decimal=NULL, valor_booleano=NULL, valor_fecha=NULL, opcion_caracteristica_id=NULL WHERE componente_accesorio_id=@0 AND caracteristica_tecnica_id=@1; SELECT @@ROWCOUNT AS changed;',
      [componenteId, characteristic.caracteristicaId, color],
    );
    if (!Number(updated[1]?.[0]?.changed ?? updated[0]?.changed) && color !== null)
      await runner.query(
        'INSERT stock.valor_caracteristica_componente(componente_accesorio_id,caracteristica_tecnica_id,valor_texto) VALUES(@0,@1,@2);',
        [componenteId, characteristic.caracteristicaId, color],
      );
  }
  private baseSelect() {
    return `SELECT c.componente_accesorio_id AS componenteId, c.tipo_elemento_tecnologico_id AS tipoId, c.marca_id AS marcaId, c.modelo_tecnologico_id AS modeloId, c.denominacion, color.valor_texto AS color, c.modalidad, c.estado, c.observaciones, c.row_version AS rowVersion, t.nombre AS tipoNombre, m.nombre AS marcaNombre, mo.denominacion AS modeloDenominacion FROM stock.componente_accesorio c INNER JOIN inv.tipo_elemento_tecnologico t ON t.tipo_elemento_tecnologico_id=c.tipo_elemento_tecnologico_id LEFT JOIN inv.marca m ON m.marca_id=c.marca_id LEFT JOIN inv.modelo_tecnologico mo ON mo.modelo_tecnologico_id=c.modelo_tecnologico_id OUTER APPLY(SELECT TOP 1 v.valor_texto FROM stock.valor_caracteristica_componente v INNER JOIN inv.caracteristica_tecnica ct ON ct.caracteristica_tecnica_id=v.caracteristica_tecnica_id WHERE v.componente_accesorio_id=c.componente_accesorio_id AND ct.codigo='COLOR') color`;
  }
  private map(row: Record<string, unknown>) {
    const { rowVersion, ...item } = row;
    return { ...item, version: encodeVersion(Buffer.from(rowVersion as Uint8Array)) };
  }
}
