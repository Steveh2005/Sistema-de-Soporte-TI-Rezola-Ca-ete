import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { PrioridadError } from '../domain/prioridad.errors';
import {
  criticidades,
  decodeVersion,
  dominio,
  encodeVersion,
  impactos,
  prioridades,
  severidades,
  textoRequerido,
  type Criticidad,
  type Impacto,
  type Prioridad,
  type Severidad,
} from '../domain/prioridad.values';
import {
  PoliticaPrioridadRepository,
  type NuevaRegla,
  type PoliticaFila,
  type ReglaFila,
} from '../infrastructure/persistence/politica-prioridad.repository';

export interface PoliticaInput {
  codigoVersion: string;
  nombre: string;
  descripcion?: string | null;
  observaciones?: string | null;
}
export interface ActualizarPoliticaInput extends PoliticaInput {
  version: string;
}
export interface ReglaInput {
  criticidad: Criticidad;
  impacto: Impacto;
  severidad: Severidad;
  prioridadResultante: Prioridad;
}
export interface ActualizarReglaInput extends ReglaInput {
  version: string;
}

@Injectable()
export class PoliticaPrioridadService {
  constructor(
    private readonly database: DatabaseService,
    private readonly repository: PoliticaPrioridadRepository,
  ) {}

  listar() {
    return this.repository.listar().then((rows) => rows.map((row) => this.mapPolitica(row)));
  }
  async obtenerPorId(id: number) {
    const politica = await this.politica(id);
    const reglas = await this.repository.reglas(id);
    return { ...this.mapPolitica(politica), reglas: reglas.map((row) => this.mapRegla(row)) };
  }
  async obtenerActiva() {
    const row = (await this.repository.activa())[0];
    return row ? this.mapPolitica(row) : null;
  }
  obtenerReglaActiva(criticidad: Criticidad, impacto: Impacto, severidad: Severidad) {
    return this.repository
      .reglaActiva(criticidad, impacto, severidad)
      .then((rows) => rows[0] ?? null);
  }

  crear(input: PoliticaInput) {
    const data = this.politicaInput(input);
    return this.database.transaction(async (runner) => {
      try {
        const inserted = (await this.repository.crear(runner, data))[0];
        if (!inserted) throw new Error('No se obtuvo la Politica creada.');
        return {
          politicaId: inserted.politicaId,
          version: encodeVersion(Buffer.from(inserted.rowVersion)),
        };
      } catch (error) {
        this.unique(
          error,
          'PRIORIDAD_POLITICA_CODIGO_DUPLICADO',
          'El codigo de Politica ya existe.',
        );
      }
    });
  }

  actualizar(id: number, input: ActualizarPoliticaInput) {
    const data = this.politicaInput(input);
    return this.database.transaction(async (runner) => {
      const politica = await this.politicaBloqueada(runner, id);
      const version = decodeVersion(input.version);
      if (!Buffer.from(politica.rowVersion).equals(version))
        throw this.conflicto('PRIORIDAD_POLITICA_VERSION_CONFLICTO');
      this.borrador(politica);
      try {
        const changed = (await this.repository.actualizar(runner, id, version, data))[0];
        if (!changed) throw this.conflicto('PRIORIDAD_POLITICA_VERSION_CONFLICTO');
        return { politicaId: id, version: encodeVersion(Buffer.from(changed.rowVersion)) };
      } catch (error) {
        this.unique(
          error,
          'PRIORIDAD_POLITICA_CODIGO_DUPLICADO',
          'El codigo de Politica ya existe.',
        );
      }
    });
  }

  crearRegla(politicaId: number, input: ReglaInput) {
    const rule = this.reglaInput(input);
    return this.database.transaction(async (runner) => {
      this.borrador(await this.politicaBloqueada(runner, politicaId));
      try {
        const inserted = (await this.repository.insertarRegla(runner, politicaId, rule))[0];
        if (!inserted) throw new Error('No se obtuvo la Regla creada.');
        return {
          reglaId: inserted.reglaId,
          version: encodeVersion(Buffer.from(inserted.rowVersion)),
        };
      } catch (error) {
        this.unique(
          error,
          'PRIORIDAD_REGLA_DIMENSION_DUPLICADA',
          'La combinacion de Regla ya existe.',
        );
      }
    });
  }

  actualizarRegla(politicaId: number, reglaId: number, input: ActualizarReglaInput) {
    const rule = this.reglaInput(input);
    return this.database.transaction(async (runner) => {
      const politica = await this.politicaBloqueada(runner, politicaId);
      const actual = (await this.repository.bloquearRegla(runner, reglaId))[0];
      if (!actual || actual.politicaId !== politicaId)
        throw new PrioridadError('PRIORIDAD_REGLA_NO_ENCONTRADA', 'La Regla no existe.', 404);
      const version = decodeVersion(input.version);
      if (!Buffer.from(actual.rowVersion).equals(version))
        throw this.conflicto('PRIORIDAD_REGLA_VERSION_CONFLICTO');
      this.borrador(politica);
      try {
        const changed = (await this.repository.actualizarRegla(runner, reglaId, version, rule))[0];
        if (!changed) throw this.conflicto('PRIORIDAD_REGLA_VERSION_CONFLICTO');
        return { reglaId, version: encodeVersion(Buffer.from(changed.rowVersion)) };
      } catch (error) {
        this.unique(
          error,
          'PRIORIDAD_REGLA_DIMENSION_DUPLICADA',
          'La combinacion de Regla ya existe.',
        );
      }
    });
  }

  activar(politicaId: number, versionEsperada: string) {
    return this.database.transaction(async (runner) => {
      await this.repository.bloquearConjunto(runner, politicaId);
      const target = await this.politicaBloqueada(runner, politicaId);
      const version = decodeVersion(versionEsperada);
      if (!Buffer.from(target.rowVersion).equals(version))
        throw this.conflicto('PRIORIDAD_POLITICA_VERSION_CONFLICTO');
      this.borrador(target);
      const reglas = await this.repository.bloquearReglas(runner, politicaId);
      // Los dominios CHECK contienen 3 x 3 x 3 combinaciones y la UQ de dimensiones evita duplicados.
      if (reglas.length !== 27)
        throw new PrioridadError(
          'PRIORIDAD_POLITICA_INCOMPLETA',
          'La Politica debe contener 27 Reglas.',
          422,
        );
      const nowRow = (await this.repository.ahoraUtc(runner))[0];
      if (!nowRow) throw new Error('No se obtuvo la hora UTC del servidor.');
      const actual = (await this.repository.activaBloqueada(runner))[0];
      if (actual && actual.politicaId !== politicaId) {
        if (
          !actual.vigenteDesde ||
          new Date(actual.vigenteDesde).getTime() === new Date(nowRow.ahora).getTime()
        )
          throw this.conflicto('PRIORIDAD_POLITICA_ACTIVACION_INTERVALO_INVALIDO');
        await this.repository.cerrarActiva(runner, actual.politicaId, nowRow.ahora);
      }
      const changed = (await this.repository.activar(runner, politicaId, version, nowRow.ahora))[0];
      if (!changed) throw this.conflicto('PRIORIDAD_POLITICA_VERSION_CONFLICTO');
      return {
        politicaId,
        version: encodeVersion(Buffer.from(changed.rowVersion)),
        vigenteDesde: new Date(nowRow.ahora).toISOString(),
      };
    });
  }

  private async politica(id: number) {
    const row = (await this.repository.obtener(id))[0];
    if (!row)
      throw new PrioridadError('PRIORIDAD_POLITICA_NO_ENCONTRADA', 'La Politica no existe.', 404);
    return row;
  }
  private async politicaBloqueada(runner: QueryRunner, id: number) {
    const row = (await this.repository.bloquearPolitica(runner, id))[0];
    if (!row)
      throw new PrioridadError('PRIORIDAD_POLITICA_NO_ENCONTRADA', 'La Politica no existe.', 404);
    return row;
  }
  private politicaInput(input: PoliticaInput) {
    return {
      codigoVersion: textoRequerido(input.codigoVersion, 'El codigo de version'),
      nombre: textoRequerido(input.nombre, 'El nombre'),
      descripcion: input.descripcion ?? null,
      observaciones: input.observaciones ?? null,
    };
  }
  private reglaInput(input: ReglaInput): NuevaRegla {
    return {
      criticidad: dominio(input.criticidad, criticidades, 'La criticidad'),
      impacto: dominio(input.impacto, impactos, 'El impacto'),
      severidad: dominio(input.severidad, severidades, 'La severidad'),
      prioridadResultante: dominio(input.prioridadResultante, prioridades, 'La prioridad'),
    };
  }
  private borrador(politica: PoliticaFila) {
    if (politica.estado !== 'BORRADOR')
      throw new PrioridadError(
        'PRIORIDAD_POLITICA_INMUTABLE',
        'La Politica no esta en BORRADOR.',
        422,
      );
  }
  private mapPolitica(row: PoliticaFila) {
    const { rowVersion, ...value } = row;
    return { ...value, version: encodeVersion(Buffer.from(rowVersion)) };
  }
  private mapRegla(row: ReglaFila) {
    const { rowVersion, ...value } = row;
    return { ...value, version: encodeVersion(Buffer.from(rowVersion)) };
  }
  private conflicto(code: string) {
    return new PrioridadError(code, 'La operacion entra en conflicto con el estado actual.', 409);
  }
  private unique(error: unknown, code: string, message: string): never {
    const driver = error as { number?: number; code?: number };
    if (
      driver.number === 2601 ||
      driver.number === 2627 ||
      driver.code === 2601 ||
      driver.code === 2627
    )
      throw new PrioridadError(code, message, 409);
    throw error;
  }
}
