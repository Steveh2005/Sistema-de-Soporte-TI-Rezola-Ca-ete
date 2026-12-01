import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { InventarioError } from '../domain/inventario.errors';
import { decodeVersion, encodeVersion, requiredText } from '../domain/inventario.values';
import { IdentificadorBienRepository } from '../infrastructure/persistence/identificador-bien.repository';

interface TipoIdentificador {
  tipoId: number;
  alcanceUnicidad: 'NINGUNA' | 'GLOBAL' | 'ANUAL';
  estado: string;
}
interface CadenaIdentificador {
  vigenteHasta: Date | null;
}
interface FilaGlobal {
  bienId: number;
}
interface FilaConVersion {
  rowVersion: Buffer;
}

@Injectable()
export class IdentificadorBienService {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: IdentificadorBienRepository,
  ) {}
  async tipos() {
    const rows = (await this.repo.tipos()) as Array<Record<string, unknown> & FilaConVersion>;
    return rows.map((x) => ({ ...x, version: encodeVersion(Buffer.from(x.rowVersion)) }));
  }
  async historial(bienId: number) {
    if (!(await this.db.transaction((r) => this.repo.bienExiste(r, bienId))))
      throw new InventarioError('INVENTARIO_BIEN_NO_ENCONTRADO', 'El Bien no existe.', 404);
    return (
      (await this.repo.historial(bienId)) as Array<Record<string, unknown> & FilaConVersion>
    ).map((x) => ({
      ...x,
      version: encodeVersion(Buffer.from(x.rowVersion)),
    }));
  }
  abrir(
    bienId: number,
    input: { tipoIdentificadorBienId: number; valor: string; vigenteDesde: string; periodoAnual?: number },
  ) {
    return this.db.transaction(async (r) => {
      const now = new Date();
      const desde = this.fecha(input.vigenteDesde, now, 'vigenteDesde');
      const valor = requiredText(input.valor, 'valor');
      const tipo = await this.preparar(r, bienId, input.tipoIdentificadorBienId, true);
      const chain = (await this.repo.cadena(r, bienId, tipo.tipoId)) as CadenaIdentificador[];
      const periodo = tipo.alcanceUnicidad === 'ANUAL' ? (input.periodoAnual ?? desde.getUTCFullYear()) : undefined;
      await this.validarGlobal(r, tipo, bienId, valor, periodo);
      if (chain.some((x) => x.vigenteHasta === null))
        throw this.conflicto('INVENTARIO_IDENTIFICADOR_ABIERTO');
      if (chain[0]?.vigenteHasta && desde < new Date(chain[0].vigenteHasta))
        throw new InventarioError(
          'INVENTARIO_VIGENCIA_INVALIDA',
          'La vigencia se insertaría dentro del historial.',
          422,
        );
      const row = (await this.repo.insertar(r, bienId, tipo.tipoId, valor, desde, periodo))[0];
      return {
        identificadorId: row.identificadorId,
        version: encodeVersion(Buffer.from(row.rowVersion)),
      };
    });
  }
  cerrar(bienId: number, id: number, input: { fechaCierre: string; version: string }) {
    return this.db.transaction(async (r) => {
      const row = await this.abierta(r, bienId, id);
      const hasta = this.fecha(input.fechaCierre, new Date(), 'fechaCierre');
      if (hasta <= new Date(row.vigenteDesde))
        throw new InventarioError(
          'INVENTARIO_VIGENCIA_INVALIDA',
          'La fecha de cierre debe ser posterior al inicio.',
          422,
        );
      const changed = (await this.repo.cerrar(r, id, hasta, decodeVersion(input.version)))[0];
      if (!changed) throw this.conflicto('INVENTARIO_VERSION_CONFLICTO');
      return {
        identificadorId: id,
        vigenteHasta: hasta.toISOString(),
        version: encodeVersion(Buffer.from(changed.rowVersion)),
      };
    });
  }
  reemplazar(
    bienId: number,
    id: number,
    input: { valor: string; fechaEfectiva: string; version: string },
  ) {
    return this.db.transaction(async (r) => {
      const row = await this.abierta(r, bienId, id);
      const fecha = this.fecha(input.fechaEfectiva, new Date(), 'fechaEfectiva');
      if (fecha <= new Date(row.vigenteDesde))
        throw new InventarioError(
          'INVENTARIO_VIGENCIA_INVALIDA',
          'La fecha efectiva debe ser posterior al inicio.',
          422,
        );
      const valor = requiredText(input.valor, 'valor');
      const tipo = await this.preparar(r, bienId, row.tipoId, true);
      await this.validarGlobal(r, tipo, bienId, valor);
      const changed = (await this.repo.cerrar(r, id, fecha, decodeVersion(input.version)))[0];
      if (!changed) throw this.conflicto('INVENTARIO_VERSION_CONFLICTO');
      const nuevo = (await this.repo.insertar(r, bienId, row.tipoId, valor, fecha))[0];
      return {
        identificadorId: nuevo.identificadorId,
        version: encodeVersion(Buffer.from(nuevo.rowVersion)),
      };
    });
  }
  private async abierta(r: QueryRunner, bienId: number, id: number) {
    const encontrada = (await this.repo.fila(r, bienId, id))[0];
    if (!encontrada)
      throw new InventarioError(
        'INVENTARIO_IDENTIFICADOR_NO_ENCONTRADO',
        'El identificador no existe.',
        404,
      );
    await this.repo.cadena(r, bienId, encontrada.tipoId);
    const row = (await this.repo.fila(r, bienId, id))[0];
    if (!row)
      throw new InventarioError(
        'INVENTARIO_IDENTIFICADOR_NO_ENCONTRADO',
        'El identificador no existe.',
        404,
      );
    if (row.vigenteHasta !== null)
      throw new InventarioError(
        'INVENTARIO_IDENTIFICADOR_CERRADO',
        'El identificador histórico es inmutable.',
        409,
      );
    return row;
  }
  private async preparar(r: QueryRunner, bienId: number, tipoId: number, nuevo: boolean) {
    if (!(await this.repo.bienExiste(r, bienId)))
      throw new InventarioError('INVENTARIO_BIEN_NO_ENCONTRADO', 'El Bien no existe.', 404);
    const tipo = await this.repo.tipo(r, tipoId);
    if (!tipo)
      throw new InventarioError(
        'INVENTARIO_TIPO_IDENTIFICADOR_NO_ENCONTRADO',
        'El Tipo de identificador no existe.',
        404,
      );
    if (nuevo && tipo.estado !== 'ACTIVO')
      throw new InventarioError(
        'INVENTARIO_TIPO_IDENTIFICADOR_INACTIVO',
        'El Tipo de identificador está inactivo.',
        422,
      );
    return tipo;
  }
  private async validarGlobal(
    r: QueryRunner,
    tipo: TipoIdentificador,
    bienId: number,
    valor: string,
    periodoAnual?: number,
  ) {
    if (
      tipo.alcanceUnicidad === 'GLOBAL' &&
      ((await this.repo.global(r, tipo.tipoId, valor, periodoAnual)) as FilaGlobal[]).some(
        (x) => Number(x.bienId) !== bienId,
      )
    )
      throw this.conflicto('INVENTARIO_IDENTIFICADOR_GLOBAL_CONFLICTO');
  }
  private fecha(value: string, now: Date, field: string) {
    const d = new Date(value);
    if (Number.isNaN(d.valueOf()) || d > now)
      throw new InventarioError('INVENTARIO_VIGENCIA_INVALIDA', `${field} no es válido.`, 422);
    return d;
  }
  private conflicto(code: string) {
    return new InventarioError(
      code,
      'La operación entra en conflicto con el historial actual.',
      409,
    );
  }
}
