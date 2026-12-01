/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { InventarioError } from '../domain/inventario.errors';
import { decodeVersion, encodeVersion, requiredText } from '../domain/inventario.values';
import { BienRepository } from '../infrastructure/persistence/bien.repository';
import { InventarioCatalogoRepository } from '../infrastructure/persistence/inventario-catalogo.repository';
import { IdentificadorBienRepository } from '../infrastructure/persistence/identificador-bien.repository';

type CaracteristicaInput = { caracteristicaId: number; valor: unknown; version?: string };
type BienInput = {
  tipoId: number;
  marcaId?: number | null;
  modeloId?: number | null;
  modeloManual?: string | null;
  descripcionInstitucional: string;
  color?: string | null;
  fechaAdquisicion?: string | null;
  condicion: string;
  estadoTecnico: string;
  estadoPatrimonial: string;
  estadoValidacion?: string;
  observaciones?: string | null;
  codigoPatrimonial?: string | null;
  numeroSerie?: string | null;
  codigoInventario?: string | null;
  caracteristicas?: CaracteristicaInput[];
};

const conditions = ['OPERATIVO', 'INOPERATIVO'];
const technicalStates = ['BUENO', 'REGULAR', 'MALO_POR_REPARAR', 'MALO_PARA_BAJA'];
const assetStates = ['ACTIVO', 'BAJA_RECOMENDADA'];
const validationStates = ['PENDIENTE_VALIDACION', 'VALIDADO', 'ANULADO'];

@Injectable()
export class InventarioService {
  constructor(
    private readonly database: DatabaseService,
    private readonly bienes: BienRepository,
    private readonly catalogos: InventarioCatalogoRepository,
    private readonly identificadores: IdentificadorBienRepository,
  ) {}

  async listarBienes(page: number, pageSize: number, search?: string) {
    const rows = (await this.bienes.list(page, pageSize, search)) as any[];
    const total = Number(rows[0]?.total ?? 0);
    return {
      items: rows.map((row) => this.mapSummary(row)),
      pagination: { page, pageSize, totalItems: total, totalPages: Math.ceil(total / pageSize) },
    };
  }
  async obtenerBien(id: number) {
    return this.database.transaction((runner) => this.obtenerBienConRunner(runner, id));
  }
  private async obtenerBienConRunner(runner: any, id: number) {
    const row = ((await this.bienes.detail(id, runner)) as any[])[0];
    if (!row) throw new InventarioError('INVENTARIO_BIEN_NO_ENCONTRADO', 'El Bien no existe.', 404);
    const values = (await this.bienes.values(runner, id)) as any[];
    return { ...this.mapDetail(row), caracteristicas: values.map((value) => this.mapValue(value)) };
  }
  tipos() {
    return this.catalogos.tipos();
  }
  marcas() {
    return this.catalogos.marcas();
  }
  modelos(tipoId?: number, marcaId?: number) {
    return this.catalogos.modelos(tipoId, marcaId);
  }
  async configuracion(tipoId: number) {
    const rows = (await this.catalogos.configuracion(tipoId)) as any[];
    const grouped = new Map<number, Record<string, unknown>>();
    for (const row of rows) {
      const id = Number(row.caracteristicaId);
      if (!grouped.has(id))
        grouped.set(id, { ...row, esObligatoria: Boolean(row.esObligatoria), opciones: [] });
      if (row.opcionId !== null)
        (grouped.get(id)!.opciones as unknown[]).push({
          opcionId: row.opcionId,
          codigo: row.opcionCodigo,
          nombre: row.opcionNombre,
        });
    }
    return [...grouped.values()].map((row) => {
      const item = { ...row };
      delete item.opcionId;
      delete item.opcionCodigo;
      delete item.opcionNombre;
      return item;
    });
  }
  crear(input: BienInput) {
    return this.database.transaction(async (runner) => {
      const normalized = this.normalize(input);
      await this.assertReferences(runner, normalized);
      const created = ((await this.bienes.create(runner, normalized)) as any[])[0];
      await this.applyValues(
        runner,
        Number(created.bienId),
        normalized.tipoId,
        input.caracteristicas ?? [],
        new Map(),
      );
      await this.assertRequired(
        runner,
        Number(created.bienId),
        normalized.tipoId,
        normalized.estadoValidacion,
      );
      await this.registrarCodigoPatrimonial(
        runner,
        Number(created.bienId),
        input.codigoPatrimonial,
      );
      await this.registrarNumeroSerie(runner, Number(created.bienId), input.numeroSerie);
      await this.registrarCodigoInventario(runner, Number(created.bienId), input.codigoInventario);
      return this.obtenerBienConRunner(runner, Number(created.bienId));
    });
  }
  private async registrarCodigoPatrimonial(
    runner: any,
    bienId: number,
    codigoPatrimonial: string | null | undefined,
  ) {
    const valor = codigoPatrimonial?.trim();
    if (!valor) return;
    const tipo = (
      await runner.query(
        `SELECT TOP 1 tipo_identificador_bien_id tipoId,alcance_unicidad alcanceUnicidad
         FROM inv.tipo_identificador_bien
         WHERE estado='ACTIVO' AND UPPER(codigo) LIKE '%PATRIMONIAL%'
         ORDER BY CASE WHEN UPPER(codigo)='PATRIMONIAL' THEN 0 ELSE 1 END, tipo_identificador_bien_id;`,
      )
    )[0];
    if (!tipo)
      throw new InventarioError(
        'INVENTARIO_TIPO_PATRIMONIAL_NO_CONFIGURADO',
        'No existe un tipo de identificador patrimonial activo.',
        422,
      );
    if (
      tipo.alcanceUnicidad === 'GLOBAL' &&
      (await this.identificadores.global(runner, Number(tipo.tipoId), valor)).length
    )
      throw new InventarioError(
        'INVENTARIO_IDENTIFICADOR_GLOBAL_CONFLICTO',
        'El código patrimonial ya está asignado a otro Bien.',
        409,
      );
    await this.identificadores.insertar(runner, bienId, Number(tipo.tipoId), valor, new Date(), new Date().getUTCFullYear());
  }
  private async registrarNumeroSerie(
    runner: any,
    bienId: number,
    numeroSerie: string | null | undefined,
  ) {
    const valor = numeroSerie?.trim();
    if (!valor) return;
    const tipo = (
      await runner.query(
        `SELECT TOP 1 tipo_identificador_bien_id tipoId
         FROM inv.tipo_identificador_bien
         WHERE estado='ACTIVO' AND UPPER(codigo)='SERIE';`,
      )
    )[0];
    if (!tipo)
      throw new InventarioError(
        'INVENTARIO_TIPO_SERIE_NO_CONFIGURADO',
        'No existe un tipo de identificador de serie activo.',
        422,
      );
    if ((await this.identificadores.cadena(runner, bienId, Number(tipo.tipoId))).some((x: any) => x.vigenteHasta === null))
      throw new InventarioError(
        'INVENTARIO_IDENTIFICADOR_ABIERTO',
        'El Bien ya tiene un número de serie vigente.',
        409,
      );
    await this.identificadores.insertar(runner, bienId, Number(tipo.tipoId), valor, new Date());
  }
  private async registrarCodigoInventario(
    runner: any,
    bienId: number,
    codigoInventario: string | null | undefined,
  ) {
    const valor = codigoInventario?.trim();
    if (!valor) return;
    const tipo = (
      await runner.query(
        `SELECT TOP 1 tipo_identificador_bien_id tipoId,alcance_unicidad alcanceUnicidad
         FROM inv.tipo_identificador_bien
         WHERE estado='ACTIVO' AND UPPER(codigo)='INVENTARIO';`,
      )
    )[0];
    if (!tipo)
      throw new InventarioError(
        'INVENTARIO_TIPO_INVENTARIO_NO_CONFIGURADO',
        'No existe un tipo de identificador de inventario activo.',
        422,
      );
    if (
      tipo.alcanceUnicidad === 'GLOBAL' &&
      (await this.identificadores.global(runner, Number(tipo.tipoId), valor)).length
    )
      throw new InventarioError(
        'INVENTARIO_IDENTIFICADOR_GLOBAL_CONFLICTO',
        'El código de inventario ya está asignado a otro Bien.',
        409,
      );
    await this.identificadores.insertar(runner, bienId, Number(tipo.tipoId), valor, new Date());
  }
  actualizar(id: number, input: Partial<BienInput> & { version: string }) {
    return this.database.transaction(async (runner) => {
      const current = ((await this.bienes.detail(id, runner)) as any[])[0];
      if (!current)
        throw new InventarioError('INVENTARIO_BIEN_NO_ENCONTRADO', 'El Bien no existe.', 404);
      const merged: BienInput = {
        tipoId: input.tipoId ?? current.tipoId,
        marcaId: input.marcaId === undefined ? current.marcaId : input.marcaId,
        modeloId: input.modeloId === undefined ? current.modeloId : input.modeloId,
        modeloManual: input.modeloManual === undefined ? current.modeloManual : input.modeloManual,
        descripcionInstitucional:
          input.descripcionInstitucional ?? current.descripcionInstitucional,
        color: input.color === undefined ? current.color : input.color,
        fechaAdquisicion:
          input.fechaAdquisicion === undefined ? current.fechaAdquisicion : input.fechaAdquisicion,
        condicion: input.condicion ?? current.condicion,
        estadoTecnico: input.estadoTecnico ?? current.estadoTecnico,
        estadoPatrimonial: input.estadoPatrimonial ?? current.estadoPatrimonial,
        estadoValidacion: input.estadoValidacion ?? current.estadoValidacion,
        observaciones:
          input.observaciones === undefined ? current.observaciones : input.observaciones,
        ...(input.caracteristicas === undefined ? {} : { caracteristicas: input.caracteristicas }),
      };
      const normalized = this.normalize(merged);
      await this.assertReferences(runner, normalized);
      const existing = (await this.bienes.values(runner, id)) as any[];
      await this.assertExistingApplicable(runner, normalized.tipoId, existing);
      const updated = (await this.bienes.update(
        runner,
        id,
        normalized,
        decodeVersion(input.version),
      )) as any[];
      if (!updated[0])
        throw new InventarioError(
          'INVENTARIO_VERSION_CONFLICTO',
          'El Bien fue modificado por otra operación.',
          409,
        );
      await this.applyValues(
        runner,
        id,
        normalized.tipoId,
        input.caracteristicas ?? [],
        new Map(existing.map((v) => [Number(v.caracteristicaId), v])),
      );
      await this.assertRequired(runner, id, normalized.tipoId, normalized.estadoValidacion);
      return this.obtenerBienConRunner(runner, id);
    });
  }

  private normalize(input: BienInput) {
    const estadoValidacion = input.estadoValidacion ?? 'PENDIENTE_VALIDACION';
    if (
      !conditions.includes(input.condicion) ||
      !technicalStates.includes(input.estadoTecnico) ||
      !assetStates.includes(input.estadoPatrimonial) ||
      !validationStates.includes(estadoValidacion)
    ) {
      throw new InventarioError(
        'INVENTARIO_ESTADO_INVALIDO',
        'Uno de los estados del Bien no es válido.',
        400,
      );
    }
    return {
      ...input,
      marcaId: input.marcaId ?? null,
      modeloId: input.modeloId ?? null,
      modeloManual: input.modeloManual?.trim() || null,
      descripcionInstitucional: requiredText(
        input.descripcionInstitucional,
        'descripcionInstitucional',
      ),
      color: input.color?.trim() || null,
      observaciones: input.observaciones?.trim() || null,
      fechaAdquisicion: input.fechaAdquisicion || null,
      estadoValidacion,
    };
  }
  private async assertReferences(runner: any, input: ReturnType<InventarioService['normalize']>) {
    const invalid = await this.catalogos.assertReferences(
      runner,
      input.tipoId,
      input.marcaId,
      input.modeloId,
    );
    if (invalid === 'MODELO_SIN_MARCA')
      throw new InventarioError(
        'INVENTARIO_MODELO_REQUIERE_MARCA',
        'El Modelo requiere una Marca.',
        422,
      );
    if (invalid)
      throw new InventarioError(
        'INVENTARIO_CATALOGO_NO_UTILIZABLE',
        `El catálogo ${invalid} no existe, está inactivo o no es coherente.`,
        422,
      );
  }
  private async assertExistingApplicable(
    runner: any,
    tipoId: number,
    values: Array<Record<string, unknown>>,
  ) {
    const configuration = await this.catalogos.configurationForType(runner, tipoId);
    const active = new Set(
      configuration
        .filter((c) => c.caracteristicaEstado === 'ACTIVO' && c.configuracionEstado === 'ACTIVO')
        .map((c) => Number(c.caracteristicaId)),
    );
    if (values.some((value) => !active.has(Number(value.caracteristicaId))))
      throw new InventarioError(
        'INVENTARIO_CARACTERISTICA_NO_APLICABLE',
        'El cambio de Tipo dejaría un valor técnico no aplicable.',
        422,
      );
  }
  private async applyValues(
    runner: any,
    bienId: number,
    tipoId: number,
    values: CaracteristicaInput[],
    existing: Map<number, Record<string, unknown>>,
  ) {
    const configuration = await this.catalogos.configurationForType(runner, tipoId);
    const allowed = new Map(
      configuration
        .filter((c) => c.caracteristicaEstado === 'ACTIVO' && c.configuracionEstado === 'ACTIVO')
        .map((c) => [Number(c.caracteristicaId), c]),
    );
    const duplicates = new Set<number>();
    for (const value of values) {
      if (duplicates.has(value.caracteristicaId))
        throw new InventarioError(
          'INVENTARIO_CARACTERISTICA_DUPLICADA',
          'Una característica solo puede recibirse una vez.',
          400,
        );
      duplicates.add(value.caracteristicaId);
      const config = allowed.get(value.caracteristicaId);
      if (!config)
        throw new InventarioError(
          'INVENTARIO_CARACTERISTICA_NO_APLICABLE',
          'La característica no está activa o no aplica al Tipo.',
          422,
          { caracteristicaId: value.caracteristicaId },
        );
      const mapped = await this.mapLogicalValue(
        runner,
        String(config.tipoValor),
        value.valor,
        value.caracteristicaId,
      );
      const previous = existing.get(value.caracteristicaId);
      if (previous) {
        if (!value.version)
          throw new InventarioError(
            'INVENTARIO_VERSION_VALOR_REQUERIDA',
            'La actualización de un valor técnico requiere versión.',
            400,
          );
        const changed = await this.bienes.updateValue(
          runner,
          Number(previous.valorId),
          mapped,
          decodeVersion(value.version),
        );
        if (!changed[0])
          throw new InventarioError(
            'INVENTARIO_VERSION_CONFLICTO',
            'El valor técnico fue modificado por otra operación.',
            409,
          );
      } else await this.bienes.insertValue(runner, bienId, value.caracteristicaId, mapped);
    }
  }
  private async mapLogicalValue(
    runner: any,
    type: string,
    value: unknown,
    caracteristicaId: number,
  ) {
    if (type === 'TEXTO' && typeof value === 'string') return { texto: value };
    if (type === 'ENTERO' && typeof value === 'number' && Number.isSafeInteger(value))
      return { entero: value };
    if (
      type === 'DECIMAL' &&
      (typeof value === 'number' ||
        (typeof value === 'string' && /^-?\d+(\.\d{1,4})?$/.test(value)))
    )
      return { decimal: String(value) };
    if (type === 'BOOLEANO' && typeof value === 'boolean') return { booleano: value };
    if (type === 'FECHA' && typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value))
      return { fecha: value };
    if (type === 'OPCION' && typeof value === 'number' && Number.isInteger(value)) {
      const options = await runner.query(
        `SELECT 1 AS existe FROM inv.opcion_caracteristica WHERE opcion_caracteristica_id=@0 AND caracteristica_tecnica_id=@1 AND estado='ACTIVO';`,
        [value, caracteristicaId],
      );
      if (options[0]) return { opcionId: value };
    }
    throw new InventarioError(
      'INVENTARIO_VALOR_TECNICO_INVALIDO',
      'El valor no corresponde al tipo de característica.',
      422,
      { caracteristicaId, tipoValor: type },
    );
  }
  private async assertRequired(runner: any, bienId: number, tipoId: number, estado: string) {
    if (estado !== 'VALIDADO') return;
    const missing = await runner.query(
      `SELECT tec.caracteristica_tecnica_id AS caracteristicaId FROM inv.tipo_elemento_caracteristica tec
      INNER JOIN inv.caracteristica_tecnica c ON c.caracteristica_tecnica_id=tec.caracteristica_tecnica_id
      LEFT JOIN inv.valor_caracteristica_bien v ON v.bien_tecnologico_id=@0 AND v.caracteristica_tecnica_id=tec.caracteristica_tecnica_id
      WHERE tec.tipo_elemento_tecnologico_id=@1 AND tec.estado='ACTIVO' AND c.estado='ACTIVO' AND tec.es_obligatoria=1 AND v.valor_caracteristica_bien_id IS NULL;`,
      [bienId, tipoId],
    );
    if (missing.length)
      throw new InventarioError(
        'INVENTARIO_CARACTERISTICAS_OBLIGATORIAS_FALTANTES',
        'Faltan características obligatorias para validar el Bien.',
        422,
        { caracteristicaIds: missing.map((row: any) => row.caracteristicaId) },
      );
  }
  private mapSummary(row: any) {
    const { rowVersion, ...item } = row;
    delete item.total;
    return { ...item, version: encodeVersion(Buffer.from(rowVersion)) };
  }
  private mapDetail(row: any) {
    const { rowVersion, ...item } = row;
    return { ...item, version: encodeVersion(Buffer.from(rowVersion)) };
  }
  private mapValue(row: any) {
    const {
      rowVersion,
      valorTexto,
      valorEntero,
      valorDecimal,
      valorBooleano,
      valorFecha,
      opcionId,
      ...item
    } = row;
    return {
      ...item,
      valor: valorTexto ?? valorEntero ?? valorDecimal ?? valorBooleano ?? valorFecha ?? opcionId,
      version: encodeVersion(Buffer.from(rowVersion)),
    };
  }
}
