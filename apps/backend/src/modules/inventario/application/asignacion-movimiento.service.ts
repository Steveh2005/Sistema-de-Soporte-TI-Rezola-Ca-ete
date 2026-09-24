import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { InventarioError } from '../domain/inventario.errors';
import { decodeVersion, encodeVersion } from '../domain/inventario.values';
import {
  AsignacionMovimientoRepository,
  type AsignacionFila,
  type NuevaAsignacion,
  type NuevoMovimiento,
} from '../infrastructure/persistence/asignacion-movimiento.repository';

type AsignacionInput = {
  modalidad: string;
  unidadOrganizacionalId: number;
  personaId?: number | null;
  fecha: string;
  observaciones?: string | null;
};
type MovimientoInput = {
  ubicacionDestinoId: number;
  fechaEfectiva: string;
  motivo?: string | null;
  observaciones?: string | null;
};

@Injectable()
export class AsignacionMovimientoService {
  constructor(
    private readonly database: DatabaseService,
    private readonly repository: AsignacionMovimientoRepository,
  ) {}

  async asignaciones(bienId: number) {
    await this.existe(bienId);
    const historial = await this.repository.asignaciones(bienId);
    const actual = historial.find((fila) => fila.vigenteHasta === null);
    return {
      actual: actual ? this.mapAsignacion(actual) : null,
      historial: historial.map((fila) => this.mapAsignacion(fila)),
    };
  }

  abrir(bienId: number, input: AsignacionInput) {
    return this.database.transaction(async (runner) => {
      const now = new Date();
      const fecha = this.fecha(input.fecha, now, 'La vigencia');
      const chain = await this.repository.cadenaAsignacion(runner, bienId);
      await this.bien(runner, bienId);
      if (chain.some((fila) => fila.vigenteHasta === null))
        throw this.conflicto('INVENTARIO_ASIGNACION_ABIERTA');
      const ultima = chain[0];
      if (ultima?.vigenteHasta && fecha < new Date(ultima.vigenteHasta))
        throw this.regla(
          'INVENTARIO_VIGENCIA_INVALIDA',
          'La vigencia se insertaría dentro del historial.',
        );
      const responsabilidad = await this.validarResponsabilidad(runner, input, fecha);
      const inserted = (
        await this.repository.insertarAsignacion(runner, {
          bienId,
          ...responsabilidad,
          fecha,
        })
      )[0];
      if (!inserted) throw new Error('No se obtuvo la Asignación creada.');
      return this.commandAsignacion(inserted.asignacionId, inserted.rowVersion);
    });
  }

  cerrar(bienId: number, asignacionId: number, input: { fechaCierre: string; version: string }) {
    return this.database.transaction(async (runner) => {
      const now = new Date();
      const fecha = this.fecha(input.fechaCierre, now, 'La fecha de cierre');
      const chain = await this.repository.cadenaAsignacion(runner, bienId);
      await this.bien(runner, bienId);
      const asignacion = chain.find((fila) => Number(fila.asignacionId) === asignacionId);
      if (!asignacion) throw this.asignacionNoEncontrada();
      if (asignacion.vigenteHasta !== null) throw this.conflicto('INVENTARIO_ASIGNACION_CERRADA');
      if (fecha <= new Date(asignacion.vigenteDesde))
        throw this.regla(
          'INVENTARIO_VIGENCIA_INVALIDA',
          'La fecha de cierre debe ser posterior al inicio.',
        );
      const changed = (
        await this.repository.cerrarAsignacion(
          runner,
          asignacionId,
          fecha,
          decodeVersion(input.version),
        )
      )[0];
      if (!changed) throw this.conflicto('INVENTARIO_VERSION_CONFLICTO');
      return {
        ...this.commandAsignacion(asignacionId, changed.rowVersion),
        vigenteHasta: fecha.toISOString(),
      };
    });
  }

  reasignar(bienId: number, asignacionId: number, input: AsignacionInput & { version: string }) {
    return this.database.transaction(async (runner) => {
      const now = new Date();
      const fecha = this.fecha(input.fecha, now, 'La fecha efectiva');
      const chain = await this.repository.cadenaAsignacion(runner, bienId);
      await this.bien(runner, bienId);
      const anterior = chain.find((fila) => Number(fila.asignacionId) === asignacionId);
      if (!anterior) throw this.asignacionNoEncontrada();
      if (anterior.vigenteHasta !== null) throw this.conflicto('INVENTARIO_ASIGNACION_CERRADA');
      if (fecha <= new Date(anterior.vigenteDesde))
        throw this.regla(
          'INVENTARIO_VIGENCIA_INVALIDA',
          'La fecha efectiva debe ser posterior al inicio.',
        );
      const responsabilidad = await this.validarResponsabilidad(runner, input, fecha);
      if (this.mismaResponsabilidad(anterior, responsabilidad))
        throw this.regla(
          'INVENTARIO_RESPONSABILIDAD_SIN_CAMBIO',
          'La responsabilidad debe cambiar.',
        );
      const closed = (
        await this.repository.cerrarAsignacion(
          runner,
          asignacionId,
          fecha,
          decodeVersion(input.version),
        )
      )[0];
      if (!closed) throw this.conflicto('INVENTARIO_VERSION_CONFLICTO');
      const inserted = (
        await this.repository.insertarAsignacion(runner, {
          bienId,
          ...responsabilidad,
          fecha,
        })
      )[0];
      if (!inserted) throw new Error('No se obtuvo la Asignación creada.');
      return this.commandAsignacion(inserted.asignacionId, inserted.rowVersion);
    });
  }

  async movimientos(bienId: number) {
    await this.existe(bienId);
    const historial = await this.repository.movimientos(bienId);
    return { situacionActual: historial[0] ?? null, historial };
  }

  regularizar(bienId: number, input: MovimientoInput & { unidadDestinoId: number }) {
    return this.movimiento(bienId, input, 'REGULARIZACION_INICIAL');
  }

  cambiarAmbiente(bienId: number, input: MovimientoInput) {
    return this.movimiento(bienId, input, 'CAMBIO_AMBIENTE');
  }

  private movimiento(
    bienId: number,
    input: MovimientoInput & { unidadDestinoId?: number },
    tipo: NuevoMovimiento['tipo'],
  ) {
    return this.database.transaction(async (runner) => {
      const now = new Date();
      const fecha = this.fecha(input.fechaEfectiva, now, 'La fecha efectiva');
      const chain = await this.repository.cadenaMovimiento(runner, bienId);
      await this.bien(runner, bienId);
      const ultimo = chain[0];
      let movimiento: NuevoMovimiento;
      if (tipo === 'REGULARIZACION_INICIAL') {
        if (ultimo) throw this.conflicto('INVENTARIO_HISTORIA_FISICA_INICIALIZADA');
        await this.assertDestinoActivo(runner, input.unidadDestinoId!, input.ubicacionDestinoId);
        movimiento = {
          bienId,
          secuencia: 1,
          tipo,
          fecha,
          unidadOrigenId: null,
          ubicacionOrigenId: null,
          unidadDestinoId: input.unidadDestinoId!,
          ubicacionDestinoId: input.ubicacionDestinoId,
          motivo: input.motivo ?? null,
          observaciones: input.observaciones ?? null,
        };
      } else {
        if (!ultimo)
          throw this.regla(
            'INVENTARIO_HISTORIA_FISICA_NO_INICIALIZADA',
            'La historia física debe inicializarse.',
          );
        if (input.ubicacionDestinoId === Number(ultimo.ubicacionDestinoId))
          throw this.regla('INVENTARIO_UBICACION_SIN_CAMBIO', 'La ubicación debe cambiar.');
        if (fecha < new Date(ultimo.fechaEfectiva))
          throw this.regla(
            'INVENTARIO_FECHA_EFECTIVA_INVALIDA',
            'La fecha efectiva no puede ser anterior.',
          );
        await this.assertUbicacionActiva(runner, input.ubicacionDestinoId);
        movimiento = {
          bienId,
          secuencia: Number(ultimo.secuencia) + 1,
          tipo,
          fecha,
          unidadOrigenId: ultimo.unidadDestinoId,
          ubicacionOrigenId: ultimo.ubicacionDestinoId,
          unidadDestinoId: ultimo.unidadDestinoId,
          ubicacionDestinoId: input.ubicacionDestinoId,
          motivo: input.motivo ?? null,
          observaciones: input.observaciones ?? null,
        };
      }
      const inserted = (await this.repository.insertarMovimiento(runner, movimiento))[0];
      if (!inserted) throw new Error('No se obtuvo el Movimiento creado.');
      return { movimientoId: inserted.movimientoId };
    });
  }

  private async existe(bienId: number) {
    return this.database.transaction((runner) => this.bien(runner, bienId));
  }

  private async bien(runner: QueryRunner, bienId: number) {
    if (!(await this.repository.bien(runner, bienId))[0])
      throw new InventarioError('INVENTARIO_BIEN_NO_ENCONTRADO', 'El Bien no existe.', 404);
  }

  private async validarResponsabilidad(
    runner: QueryRunner,
    input: AsignacionInput,
    fecha: Date,
  ): Promise<Omit<NuevaAsignacion, 'bienId' | 'fecha'>> {
    const personaId = input.personaId ?? null;
    if (input.modalidad !== 'INDIVIDUAL' && input.modalidad !== 'UNIDAD_ORGANIZACIONAL')
      throw this.regla('INVENTARIO_MODALIDAD_INVALIDA', 'La modalidad no es válida.');
    if (input.modalidad === 'INDIVIDUAL' && personaId === null)
      throw this.regla(
        'INVENTARIO_RESPONSABILIDAD_INVALIDA',
        'La modalidad INDIVIDUAL requiere Persona.',
      );
    if (input.modalidad === 'UNIDAD_ORGANIZACIONAL' && personaId !== null)
      throw this.regla(
        'INVENTARIO_RESPONSABILIDAD_INVALIDA',
        'La modalidad UNIDAD_ORGANIZACIONAL no admite Persona.',
      );
    await this.assertUnidadActiva(runner, input.unidadOrganizacionalId);
    if (personaId !== null && !(await this.repository.bloquearPersona(runner, personaId))[0])
      throw new InventarioError('INVENTARIO_PERSONA_NO_ENCONTRADA', 'La Persona no existe.', 404);
    if (
      personaId !== null &&
      !(
        await this.repository.pertenecePersonaUnidad(
          runner,
          personaId,
          input.unidadOrganizacionalId,
          fecha,
        )
      )[0]
    )
      throw this.regla(
        'INVENTARIO_PERSONA_FUERA_UNIDAD',
        'La Persona no pertenece a la Unidad en la fecha efectiva.',
      );
    return {
      modalidad: input.modalidad,
      unidadId: input.unidadOrganizacionalId,
      personaId,
      observaciones: input.observaciones ?? null,
    };
  }

  private async assertDestinoActivo(runner: QueryRunner, unidadId: number, ubicacionId: number) {
    await this.assertUnidadActiva(runner, unidadId);
    await this.assertUbicacionActiva(runner, ubicacionId);
  }

  private async assertUnidadActiva(runner: QueryRunner, unidadId: number) {
    const unidad = (await this.repository.unidadActiva(runner, unidadId))[0];
    if (!unidad)
      throw new InventarioError('INVENTARIO_UNIDAD_NO_ENCONTRADA', 'La Unidad no existe.', 404);
    if (unidad.estado !== 'ACTIVA')
      throw this.regla('INVENTARIO_RECURSO_NO_UTILIZABLE', 'La Unidad no está activa.');
  }

  private async assertUbicacionActiva(runner: QueryRunner, ubicacionId: number) {
    const ubicacion = (await this.repository.ubicacionActiva(runner, ubicacionId))[0];
    if (!ubicacion)
      throw new InventarioError(
        'INVENTARIO_UBICACION_NO_ENCONTRADA',
        'La Ubicación no existe.',
        404,
      );
    if (ubicacion.estado !== 'ACTIVA')
      throw this.regla('INVENTARIO_RECURSO_NO_UTILIZABLE', 'La Ubicación no está activa.');
  }

  private mismaResponsabilidad(
    anterior: AsignacionFila,
    nueva: Omit<NuevaAsignacion, 'bienId' | 'fecha'>,
  ) {
    return (
      anterior.modalidad === nueva.modalidad &&
      Number(anterior.unidadOrganizacionalId) === nueva.unidadId &&
      (anterior.personaId ?? null) === (nueva.personaId ?? null)
    );
  }

  private fecha(value: string, now: Date, subject: string) {
    const date = new Date(value);
    if (Number.isNaN(date.valueOf()) || date > now)
      throw this.regla('INVENTARIO_VIGENCIA_INVALIDA', `${subject} no es válida.`);
    return date;
  }

  private commandAsignacion(asignacionId: number, rowVersion: Buffer) {
    return { asignacionId, version: encodeVersion(Buffer.from(rowVersion)) };
  }

  private mapAsignacion(fila: AsignacionFila) {
    const { rowVersion, ...asignacion } = fila;
    return { ...asignacion, version: encodeVersion(Buffer.from(rowVersion)) };
  }

  private regla(code: string, message: string) {
    return new InventarioError(code, message, 422);
  }

  private conflicto(code: string) {
    return new InventarioError(
      code,
      'La operación entra en conflicto con el historial actual.',
      409,
    );
  }

  private asignacionNoEncontrada() {
    return new InventarioError(
      'INVENTARIO_ASIGNACION_NO_ENCONTRADA',
      'La asignación no existe.',
      404,
    );
  }
}
