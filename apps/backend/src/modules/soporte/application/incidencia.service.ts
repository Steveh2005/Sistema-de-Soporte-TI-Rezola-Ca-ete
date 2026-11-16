import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { ResolucionPrioridadService } from '../../prioridad/application/resolucion-prioridad.service';
import {
  prioridades,
  type Criticidad,
  type Prioridad,
} from '../../prioridad/domain/prioridad.values';
import { SoporteError } from '../domain/soporte.errors';
import {
  decodeVersion,
  encodeVersion,
  estadosIncidencia,
  impactosIncidencia,
  severidadesIncidencia,
  textoRequerido,
  type EstadoIncidencia,
  type ImpactoIncidencia,
  type SeveridadIncidencia,
} from '../domain/soporte.values';
import {
  IncidenciaRepository,
  type DeterminacionFila,
  type EstadoFila,
  type IncidenciaFila,
} from '../infrastructure/persistence/incidencia.repository';

export type CrearIncidencia = {
  solicitudSoporteId: number;
  clasificacionIncidenciaId: number;
  bienTecnologicoId?: number | null;
  referenciaOriginalBien?: string | null;
  problema: string;
  impacto: ImpactoIncidencia;
  severidad: SeveridadIncidencia;
  observaciones?: string | null;
};

export type ActualizarImpactoSeveridadIncidencia = {
  impacto: ImpactoIncidencia;
  severidad: SeveridadIncidencia;
  version: string;
};

export type IdentificarBienIncidencia = {
  bienTecnologicoId: number | null;
  version: string;
};

export type ConsultaIncidencias = {
  page?: number;
  pageSize?: number;
  q?: string;
  solicitudId?: number;
  unidadSolicitanteId?: number;
  clasificacionIncidenciaId?: number;
  estadoActual?: EstadoIncidencia;
  prioridadActual?: string;
  bienTecnologicoId?: number;
};

export type AjustarPrioridadManualIncidencia = {
  prioridad: Prioridad;
  motivo: string | null | undefined;
  secuenciaPrioridadEsperada: number;
};

@Injectable()
export class IncidenciaService {
  constructor(
    private readonly database: DatabaseService,
    private readonly repository: IncidenciaRepository,
    private readonly resolucionPrioridad: ResolucionPrioridadService,
  ) {}

  crearIncidencia(input: CrearIncidencia) {
    return this.database.transaction((runner) => this.crearIncidenciaEnTransaccion(runner, input));
  }

  async listar(input: ConsultaIncidencias = {}) {
    const query = this.normalizarConsulta(input);
    const rows = await this.repository.listarReadModel(query);
    const total = Number(rows[0]?.total ?? 0);
    return {
      items: rows.map((row) => this.mapResumen(row)),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        totalItems: total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  }

  async crearIncidenciaEnTransaccion(runner: QueryRunner, input: CrearIncidencia) {
    const data = this.creacion(input);
    const solicitud = (await this.repository.bloquearSolicitud(runner, data.solicitudSoporteId))[0];
    if (!solicitud)
      throw this.error('SOPORTE_SOLICITUD_NO_ENCONTRADA', 'La Solicitud no existe.', 404);
    const clasificacion = (
      await this.repository.clasificacionBloqueada(runner, data.clasificacionIncidenciaId)
    )[0];
    if (!clasificacion)
      throw this.error('SOPORTE_CLASIFICACION_NO_ENCONTRADA', 'La Clasificacion no existe.', 404);
    if (clasificacion.estado !== 'ACTIVO')
      throw this.error('SOPORTE_CLASIFICACION_INACTIVA', 'La Clasificacion no esta activa.', 422);
    if (
      data.bienTecnologicoId !== null &&
      !(await this.repository.bienExiste(runner, data.bienTecnologicoId))[0]
    )
      throw this.error('SOPORTE_BIEN_NO_ENCONTRADO', 'El Bien no existe.', 404);
    try {
      const codigo = await this.siguienteCodigo(runner);
      const inserted = (await this.repository.insertarIncidencia(runner, { ...data, codigo }))[0];
      if (!inserted) throw new Error('No se obtuvo la Incidencia creada.');
      await this.repository.insertarEstado(runner, {
        incidenciaId: inserted.incidenciaId,
        secuencia: 1,
        estadoAnterior: null,
        estadoNuevo: 'REGISTRADA',
        motivo: null,
        observaciones: null,
      });
      await this.insertarNuevaDeterminacionCalculada(
        runner,
        inserted.incidenciaId,
        data.impacto,
        data.severidad,
        solicitud.unidadId,
      );
      return {
        incidenciaId: inserted.incidenciaId,
        codigo,
        version: Buffer.from(inserted.rowVersion).toString('base64url'),
      };
    } catch (error) {
      this.duplicadoCodigo(error);
    }
  }

  cambiarEstado(
    incidenciaId: number,
    estadoNuevo: EstadoIncidencia,
    motivo: string | null | undefined,
    observaciones: string | null | undefined,
    secuenciaEstadoEsperada: number,
  ) {
    return this.database.transaction(async (runner) => {
      await this.incidenciaBloqueada(runner, incidenciaId);
      const cadena = await this.repository.cadenaEstados(runner, incidenciaId);
      const ultimo = cadena[0];
      if (!ultimo || ultimo.secuencia !== secuenciaEstadoEsperada)
        throw this.error(
          'SOPORTE_ESTADO_CONFLICTO',
          'La secuencia de Estado ya no es actual.',
          409,
        );
      this.estado(estadoNuevo);
      if (!this.transiciones[ultimo.estadoNuevo].includes(estadoNuevo))
        throw this.error(
          'SOPORTE_TRANSICION_ESTADO_INVALIDA',
          'La transicion de Estado no es valida.',
          422,
        );
      const motivoFinal = motivo == null ? null : motivo.trim();
      if (estadoNuevo === 'ANULADA' && !motivoFinal)
        throw this.error('SOPORTE_MOTIVO_ANULACION_REQUERIDO', 'ANULADA requiere motivo.', 422);
      const inserted = (
        await this.repository.insertarEstado(runner, {
          incidenciaId,
          secuencia: ultimo.secuencia + 1,
          estadoAnterior: ultimo.estadoNuevo,
          estadoNuevo,
          motivo: motivoFinal,
          observaciones: observaciones ?? null,
        })
      )[0];
      if (!inserted) throw new Error('No se obtuvo el Cambio de Estado creado.');
      return {
        cambioEstadoId: inserted.cambioEstadoId,
        secuencia: ultimo.secuencia + 1,
        fecha: new Date(inserted.fecha).toISOString(),
      };
    });
  }

  actualizarImpactoSeveridad(incidenciaId: number, input: ActualizarImpactoSeveridadIncidencia) {
    return this.database.transaction(async (runner) => {
      const incidencia = await this.incidenciaBloqueada(runner, incidenciaId);
      const versionEsperada = decodeVersion(input.version);
      if (!Buffer.from(incidencia.rowVersion).equals(versionEsperada))
        throw this.error(
          'SOPORTE_INCIDENCIA_VERSION_CONFLICTO',
          'La Incidencia fue modificada por otra operacion.',
          409,
        );
      const estados = await this.repository.cadenaEstados(runner, incidenciaId);
      const estadoActual = estados[0]?.estadoNuevo;
      if (estadoActual === 'CERRADA' || estadoActual === 'ANULADA')
        throw this.error(
          'SOPORTE_INCIDENCIA_TERMINAL_NO_EDITABLE',
          'No se puede modificar el impacto o la severidad de una incidencia en estado terminal.',
          409,
        );
      const impacto = this.impacto(input.impacto);
      const severidad = this.severidad(input.severidad);
      if (incidencia.impacto === impacto && incidencia.severidad === severidad)
        return { incidenciaId, version: encodeVersion(Buffer.from(incidencia.rowVersion)) };
      const changed = (
        await this.repository.actualizarImpactoSeveridad(
          runner,
          incidenciaId,
          versionEsperada,
          impacto,
          severidad,
        )
      )[0];
      if (!changed)
        throw this.error(
          'SOPORTE_INCIDENCIA_VERSION_CONFLICTO',
          'La Incidencia fue modificada por otra operacion.',
          409,
        );
      const solicitud = (
        await this.repository.bloquearSolicitud(runner, incidencia.solicitudSoporteId)
      )[0];
      if (!solicitud)
        throw this.error('SOPORTE_SOLICITUD_NO_ENCONTRADA', 'La Solicitud no existe.', 404);
      await this.insertarNuevaDeterminacionCalculada(
        runner,
        incidenciaId,
        impacto,
        severidad,
        solicitud.unidadId,
      );
      return { incidenciaId, version: encodeVersion(Buffer.from(changed.rowVersion)) };
    });
  }

  identificarBien(incidenciaId: number, input: IdentificarBienIncidencia) {
    return this.database.transaction(async (runner) => {
      const incidencia = await this.incidenciaBloqueada(runner, incidenciaId);
      const versionEsperada = decodeVersion(input.version);
      if (!Buffer.from(incidencia.rowVersion).equals(versionEsperada))
        throw this.error(
          'SOPORTE_INCIDENCIA_VERSION_CONFLICTO',
          'La Incidencia fue modificada por otra operacion.',
          409,
        );
      const estadoActual = (await this.repository.cadenaEstados(runner, incidenciaId))[0]
        ?.estadoNuevo;
      if (estadoActual === 'CERRADA' || estadoActual === 'ANULADA')
        throw this.error(
          'SOPORTE_INCIDENCIA_TERMINAL_BIEN_NO_MODIFICABLE',
          'No se puede modificar el Bien asociado a una incidencia en estado terminal.',
          409,
        );
      if (incidencia.bienTecnologicoId === input.bienTecnologicoId)
        return { incidenciaId, version: encodeVersion(Buffer.from(incidencia.rowVersion)) };
      if (
        input.bienTecnologicoId !== null &&
        !(await this.repository.bienExiste(runner, input.bienTecnologicoId))[0]
      )
        throw this.error('SOPORTE_BIEN_NO_ENCONTRADO', 'El Bien no existe.', 404);
      const changed = (
        await this.repository.actualizarBienTecnologico(
          runner,
          incidenciaId,
          versionEsperada,
          input.bienTecnologicoId,
        )
      )[0];
      if (!changed)
        throw this.error(
          'SOPORTE_INCIDENCIA_VERSION_CONFLICTO',
          'La Incidencia fue modificada por otra operacion.',
          409,
        );
      return { incidenciaId, version: encodeVersion(Buffer.from(changed.rowVersion)) };
    });
  }

  ajustarPrioridadManual(incidenciaId: number, input: AjustarPrioridadManualIncidencia) {
    const prioridad = this.prioridad(input.prioridad);
    const motivo = this.motivoAjustePrioridad(input.motivo);
    return this.database.transaction(async (runner) => {
      const incidencia = await this.incidenciaBloqueada(runner, incidenciaId);
      const estadoActual = (await this.repository.cadenaEstados(runner, incidenciaId))[0]
        ?.estadoNuevo;
      if (estadoActual === 'CERRADA' || estadoActual === 'ANULADA')
        throw this.error(
          'SOPORTE_INCIDENCIA_TERMINAL_PRIORIDAD_NO_AJUSTABLE',
          'No se puede ajustar manualmente la prioridad de una incidencia en estado terminal.',
          409,
        );
      const solicitud = (
        await this.repository.bloquearSolicitud(runner, incidencia.solicitudSoporteId)
      )[0];
      if (!solicitud)
        throw this.error('SOPORTE_SOLICITUD_NO_ENCONTRADA', 'La Solicitud no existe.', 404);
      const cadena = await this.repository.cadenaDeterminaciones(runner, incidenciaId);
      const secuenciaActual = cadena[0]?.secuencia ?? 0;
      if (secuenciaActual !== input.secuenciaPrioridadEsperada)
        throw this.error(
          'SOPORTE_PRIORIDAD_CONFLICTO',
          'La prioridad de la incidencia fue modificada por otra operación.',
          409,
        );
      const criticidad = await this.criticidadEfectiva(runner, solicitud.unidadId);
      const inserted = (
        await this.repository.insertarAjusteManual(runner, {
          incidenciaId,
          secuencia: secuenciaActual + 1,
          criticidadSnapshot: criticidad,
          impactoSnapshot: incidencia.impacto,
          severidadSnapshot: incidencia.severidad,
          prioridadSnapshot: prioridad,
          motivoAjuste: motivo,
        })
      )[0];
      if (!inserted) throw new Error('No se obtuvo la Determinacion creada.');
      return {
        determinacionPrioridadId: inserted.determinacionPrioridadId,
        secuencia: secuenciaActual + 1,
        fecha: new Date(inserted.fecha).toISOString(),
      };
    });
  }

  async obtenerPorId(incidenciaId: number) {
    const incidencia = (await this.repository.obtenerReadModel(incidenciaId))[0];
    if (!incidencia)
      throw this.error('SOPORTE_INCIDENCIA_NO_ENCONTRADA', 'La Incidencia no existe.', 404);
    const [estados, determinaciones] = await Promise.all([
      this.repository.estados(incidenciaId),
      this.repository.determinaciones(incidenciaId),
    ]);
    return {
      ...this.mapDetalle(incidencia),
      historialEstado: estados.map((estado) => this.mapEstado(estado)),
      historialPrioridad: determinaciones.map((determinacion) =>
        this.mapDeterminacion(determinacion),
      ),
    };
  }

  /** Primitiva interna para 4F; no expone ajuste manual ni recalculo por HTTP. */
  async insertarNuevaDeterminacionCalculada(
    runner: QueryRunner,
    incidenciaId: number,
    impacto: ImpactoIncidencia,
    severidad: SeveridadIncidencia,
    unidadSolicitanteId: number,
  ) {
    const cadena = await this.repository.cadenaDeterminaciones(runner, incidenciaId);
    const criticidad = await this.criticidadEfectiva(runner, unidadSolicitanteId);
    const resuelta = await this.resolucionPrioridad.resolverCalculada(
      runner,
      criticidad,
      impacto,
      severidad,
    );
    const inserted = await this.repository.insertarDeterminacion(runner, {
      incidenciaId,
      secuencia: (cadena[0]?.secuencia ?? 0) + 1,
      criticidadSnapshot: criticidad,
      impactoSnapshot: impacto,
      severidadSnapshot: severidad,
      prioridadSnapshot: resuelta.prioridadResultante,
      reglaPoliticaPrioridadId: resuelta.reglaId,
    });
    if (!inserted[0]) throw new Error('No se obtuvo la Determinacion creada.');
    return inserted[0];
  }

  private async criticidadEfectiva(runner: QueryRunner, unidadId: number): Promise<Criticidad> {
    const visited = new Set<number>();
    let actual: number | null = unidadId;
    while (actual !== null) {
      if (visited.has(actual))
        throw this.error(
          'SOPORTE_UNIDAD_CICLICA',
          'La jerarquia de Unidad contiene un ciclo.',
          500,
        );
      visited.add(actual);
      const unidad:
        | {
            unidadId: number;
            unidadPadreId: number | null;
            criticidadConfigurada: string | null;
          }
        | undefined = (await this.repository.unidadCriticidad(runner, actual))[0];
      if (!unidad)
        throw this.error('SOPORTE_UNIDAD_NO_ENCONTRADA', 'La Unidad solicitante no existe.', 404);
      if (unidad.criticidadConfigurada !== null) return unidad.criticidadConfigurada as Criticidad;
      actual = unidad.unidadPadreId;
    }
    return 'NORMAL';
  }

  private creacion(
    input: CrearIncidencia,
  ): Omit<IncidenciaFila, 'incidenciaId' | 'rowVersion' | 'codigo'> {
    return {
      solicitudSoporteId: input.solicitudSoporteId,
      clasificacionIncidenciaId: input.clasificacionIncidenciaId,
      bienTecnologicoId: input.bienTecnologicoId ?? null,
      referenciaOriginalBien: input.referenciaOriginalBien ?? null,
      problema: textoRequerido(input.problema, 'El problema'),
      impacto: this.impacto(input.impacto),
      severidad: this.severidad(input.severidad),
      observaciones: input.observaciones ?? null,
    };
  }

  private async siguienteCodigo(runner: QueryRunner) {
    const next = (await this.repository.obtenerSiguienteCodigoIncidencia(runner))[0];
    if (!next) throw new Error('No se obtuvo el correlativo de Incidencia.');
    return `INC-${String(next.correlativo).padStart(10, '0')}`;
  }
  private async incidenciaBloqueada(runner: QueryRunner, id: number) {
    const row = (await this.repository.bloquearIncidencia(runner, id))[0];
    if (!row) throw this.error('SOPORTE_INCIDENCIA_NO_ENCONTRADA', 'La Incidencia no existe.', 404);
    return row;
  }
  private normalizarConsulta(input: ConsultaIncidencias) {
    return {
      page: input.page && input.page > 0 ? Math.floor(input.page) : 1,
      pageSize: input.pageSize && input.pageSize > 0 ? Math.floor(input.pageSize) : 25,
      ...(input.q?.trim() ? { q: input.q.trim() } : {}),
      ...(input.solicitudId === undefined ? {} : { solicitudId: input.solicitudId }),
      ...(input.unidadSolicitanteId === undefined
        ? {}
        : { unidadSolicitanteId: input.unidadSolicitanteId }),
      ...(input.clasificacionIncidenciaId === undefined
        ? {}
        : { clasificacionIncidenciaId: input.clasificacionIncidenciaId }),
      ...(input.estadoActual === undefined ? {} : { estadoActual: input.estadoActual }),
      ...(input.prioridadActual === undefined ? {} : { prioridadActual: input.prioridadActual }),
      ...(input.bienTecnologicoId === undefined
        ? {}
        : { bienTecnologicoId: input.bienTecnologicoId }),
    };
  }
  private impacto(value: string): ImpactoIncidencia {
    if (!impactosIncidencia.includes(value as ImpactoIncidencia))
      throw this.error('SOPORTE_INCIDENCIA_INVALIDA', 'El impacto no es valido.', 422);
    return value as ImpactoIncidencia;
  }
  private severidad(value: string): SeveridadIncidencia {
    if (!severidadesIncidencia.includes(value as SeveridadIncidencia))
      throw this.error('SOPORTE_INCIDENCIA_INVALIDA', 'La severidad no es valida.', 422);
    return value as SeveridadIncidencia;
  }
  private prioridad(value: string): Prioridad {
    if (!prioridades.includes(value as Prioridad))
      throw this.error('SOPORTE_INCIDENCIA_INVALIDA', 'La prioridad no es valida.', 422);
    return value as Prioridad;
  }
  private motivoAjustePrioridad(value: string | null | undefined) {
    const normalized = value?.trim();
    if (!normalized)
      throw this.error(
        'SOPORTE_MOTIVO_AJUSTE_PRIORIDAD_REQUERIDO',
        'El motivo del ajuste manual de prioridad es obligatorio.',
        422,
      );
    return normalized;
  }
  private estado(value: string): asserts value is EstadoIncidencia {
    if (!estadosIncidencia.includes(value as EstadoIncidencia))
      throw this.error('SOPORTE_TRANSICION_ESTADO_INVALIDA', 'El Estado no es valido.', 422);
  }
  private map(row: IncidenciaFila) {
    const { rowVersion, ...value } = row;
    return { ...value, version: Buffer.from(rowVersion).toString('base64url') };
  }
  private mapResumen(row: Record<string, unknown> & { rowVersion: Buffer }) {
    const {
      rowVersion,
      clasificacionIncidenciaId,
      clasificacionCodigo,
      clasificacionNombre,
      unidadSolicitanteId,
      unidadSolicitanteNombre,
      ...value
    } = row;
    delete value.total;
    return {
      ...value,
      incidenciaId: row.incidenciaId,
      codigo: row.codigo,
      solicitudId: row.solicitudSoporteId,
      clasificacion: {
        clasificacionIncidenciaId,
        codigo: clasificacionCodigo,
        nombre: clasificacionNombre,
      },
      unidadSolicitante: { unidadId: unidadSolicitanteId, nombre: unidadSolicitanteNombre },
      version: encodeVersion(Buffer.from(rowVersion)),
    };
  }
  private mapDetalle(row: Record<string, unknown> & { rowVersion: Buffer }) {
    const {
      rowVersion,
      clasificacionIncidenciaId,
      clasificacionCodigo,
      clasificacionNombre,
      unidadSolicitanteId,
      unidadSolicitanteNombre,
      solicitudReferenciasExternas,
      solicitudFechaRecepcion,
      solicitudAsunto,
      solicitudDescripcion,
      solicitudPersonaSolicitanteId,
      solicitudRemitenteSnapshot,
      solicitudObservaciones,
      ...value
    } = row;
    return {
      ...value,
      clasificacion: {
        clasificacionIncidenciaId,
        codigo: clasificacionCodigo,
        nombre: clasificacionNombre,
      },
      unidadSolicitante: { unidadId: unidadSolicitanteId, nombre: unidadSolicitanteNombre },
      solicitud: {
        solicitudId: value.solicitudSoporteId,
        referenciasExternas: solicitudReferenciasExternas,
        fechaRecepcion: new Date(solicitudFechaRecepcion as Date).toISOString(),
        asunto: solicitudAsunto,
        descripcion: solicitudDescripcion,
        personaSolicitanteId: solicitudPersonaSolicitanteId,
        remitenteSnapshot: solicitudRemitenteSnapshot,
        observaciones: solicitudObservaciones,
        unidadSolicitante: { unidadId: unidadSolicitanteId, nombre: unidadSolicitanteNombre },
      },
      version: encodeVersion(Buffer.from(rowVersion)),
    };
  }
  private mapEstado(row: EstadoFila) {
    return { ...row, fecha: new Date(row.fecha).toISOString() };
  }
  private mapDeterminacion(row: DeterminacionFila) {
    return { ...row, fecha: new Date(row.fecha).toISOString() };
  }
  private duplicadoCodigo(error: unknown): never {
    const driver = error as { number?: number; code?: number };
    if ([2601, 2627].includes(driver.number ?? driver.code ?? 0))
      throw this.error(
        'SOPORTE_INCIDENCIA_CODIGO_DUPLICADO',
        'El codigo de Incidencia ya existe.',
        409,
      );
    throw error;
  }
  private error(code: string, message: string, status: 400 | 404 | 409 | 422 | 500) {
    return new SoporteError(code, message, status);
  }
  private readonly transiciones: Record<EstadoIncidencia, readonly EstadoIncidencia[]> = {
    REGISTRADA: ['EN_ATENCION', 'ANULADA'],
    EN_ATENCION: ['EN_ESPERA', 'RESUELTA', 'ANULADA'],
    EN_ESPERA: ['EN_ATENCION', 'ANULADA'],
    RESUELTA: ['EN_ATENCION', 'CERRADA'],
    CERRADA: [],
    ANULADA: [],
  };
}
