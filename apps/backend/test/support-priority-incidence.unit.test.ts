import { describe, expect, it, vi } from 'vitest';
import { ResolucionPrioridadService } from '../src/modules/prioridad/application/resolucion-prioridad.service';
import { PoliticaPrioridadRepository } from '../src/modules/prioridad/infrastructure/persistence/politica-prioridad.repository';
import { IncidenciaService } from '../src/modules/soporte/application/incidencia.service';
import { IncidenciaRepository } from '../src/modules/soporte/infrastructure/persistence/incidencia.repository';

const version = Buffer.alloc(8, 1);
const versionActualizada = Buffer.alloc(8, 2);
const transaction = vi.fn(<T>(work: (runner: object) => Promise<T>) => work({}));
const db = { transaction };

function services(overrides: Record<string, unknown> = {}) {
  const repository = {
    listarReadModel: vi.fn().mockResolvedValue([]),
    obtenerReadModel: vi.fn().mockResolvedValue([]),
    bloquearSolicitud: vi.fn().mockResolvedValue([{ solicitudId: 4, unidadId: 9 }]),
    clasificacionBloqueada: vi.fn().mockResolvedValue([{ clasificacionId: 3, estado: 'ACTIVO' }]),
    bienExiste: vi.fn().mockResolvedValue([{ bienId: 7 }]),
    obtenerSiguienteCodigoIncidencia: vi.fn().mockResolvedValue([{ correlativo: 1 }]),
    insertarIncidencia: vi.fn().mockResolvedValue([{ incidenciaId: 11, rowVersion: version }]),
    insertarEstado: vi
      .fn()
      .mockResolvedValue([{ cambioEstadoId: 13, fecha: new Date('2026-01-01Z') }]),
    cadenaDeterminaciones: vi.fn().mockResolvedValue([]),
    unidadCriticidad: vi
      .fn()
      .mockResolvedValue([{ unidadId: 9, unidadPadreId: null, criticidadConfigurada: null }]),
    bloquearIncidencia: vi.fn().mockResolvedValue([
      {
        incidenciaId: 11,
        solicitudSoporteId: 4,
        impacto: 'BAJO',
        severidad: 'BAJA',
        bienTecnologicoId: null,
        rowVersion: version,
      },
    ]),
    actualizarImpactoSeveridad: vi.fn().mockResolvedValue([{ rowVersion: versionActualizada }]),
    actualizarBienTecnologico: vi.fn().mockResolvedValue([{ rowVersion: versionActualizada }]),
    cadenaEstados: vi.fn().mockResolvedValue([{ secuencia: 1, estadoNuevo: 'REGISTRADA' }]),
    obtener: vi.fn().mockResolvedValue([{ incidenciaId: 11, rowVersion: version }]),
    estados: vi.fn().mockResolvedValue([]),
    determinaciones: vi.fn().mockResolvedValue([]),
    insertarDeterminacion: vi
      .fn()
      .mockResolvedValue([{ determinacionPrioridadId: 17, fecha: new Date('2026-01-01Z') }]),
    insertarAjusteManual: vi
      .fn()
      .mockResolvedValue([{ determinacionPrioridadId: 18, fecha: new Date('2026-01-02Z') }]),
    ...overrides,
  };
  const prioridad = {
    resolverCalculada: vi
      .fn()
      .mockResolvedValue({ politicaId: 1, reglaId: 2, prioridadResultante: 'MEDIA' }),
  };
  return {
    repository,
    prioridad,
    service: new IncidenciaService(
      db as never,
      repository as unknown as IncidenciaRepository,
      prioridad as unknown as ResolucionPrioridadService,
    ),
  };
}
const create = {
  solicitudSoporteId: 4,
  clasificacionIncidenciaId: 3,
  problema: ' Equipo sin servicio ',
  impacto: 'ALTO' as const,
  severidad: 'ALTA' as const,
};

describe('Incidencia interna y determinacion calculada', () => {
  it('el wrapper standalone abre una transaccion y delega en la primitiva', async () => {
    const { service } = services();
    transaction.mockClear();
    const primitive = vi.spyOn(service, 'crearIncidenciaEnTransaccion').mockResolvedValue({
      incidenciaId: 11,
      codigo: 'INC-0000000001',
      version: 'AQEBAQEBAQE',
    });
    await expect(service.crearIncidencia(create)).resolves.toEqual({
      incidenciaId: 11,
      codigo: 'INC-0000000001',
      version: 'AQEBAQEBAQE',
    });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(primitive).toHaveBeenCalledWith({}, create);
  });

  it('la primitiva usa el runner recibido sin abrir una transaccion propia', async () => {
    const { repository, service } = services();
    transaction.mockClear();
    const runner = {};
    await service.crearIncidenciaEnTransaccion(runner as never, create);
    expect(transaction).not.toHaveBeenCalled();
    expect(repository.bloquearSolicitud).toHaveBeenCalledWith(runner, create.solicitudSoporteId);
    expect(repository.insertarIncidencia).toHaveBeenCalledWith(
      runner,
      expect.objectContaining({ codigo: 'INC-0000000001' }),
    );
    expect(repository.insertarEstado).toHaveBeenCalledWith(runner, expect.any(Object));
    expect(repository.insertarDeterminacion).toHaveBeenCalledWith(runner, expect.any(Object));
  });

  it('crea Incidencia, estado REGISTRADA y CALCULADA inicial en la misma transaccion', async () => {
    const { repository, prioridad, service } = services();
    await expect(service.crearIncidencia(create)).resolves.toEqual({
      incidenciaId: 11,
      codigo: 'INC-0000000001',
      version: 'AQEBAQEBAQE',
    });
    expect(repository.insertarEstado).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ secuencia: 1, estadoAnterior: null, estadoNuevo: 'REGISTRADA' }),
    );
    expect(repository.insertarDeterminacion).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        secuencia: 1,
        criticidadSnapshot: 'NORMAL',
        impactoSnapshot: 'ALTO',
        severidadSnapshot: 'ALTA',
        prioridadSnapshot: 'MEDIA',
        reglaPoliticaPrioridadId: 2,
      }),
    );
    expect(prioridad.resolverCalculada).toHaveBeenCalledWith({}, 'NORMAL', 'ALTO', 'ALTA');
  });
  it('hace rollback semantico cuando no existe Politica ACTIVA', async () => {
    const { service } = services({});
    const failing = new IncidenciaService(
      db as never,
      services().repository as never,
      {
        resolverCalculada: vi
          .fn()
          .mockRejectedValue({ code: 'PRIORIDAD_POLITICA_ACTIVA_REQUERIDA', status: 422 }),
      } as never,
    );
    await expect(failing.crearIncidencia(create)).rejects.toMatchObject({
      code: 'PRIORIDAD_POLITICA_ACTIVA_REQUERIDA',
    });
    expect(service).toBeDefined();
  });
  it('rechaza Clasificacion INACTIVA y codigo duplicado', async () => {
    await expect(
      services({
        clasificacionBloqueada: vi.fn().mockResolvedValue([{ estado: 'INACTIVO' }]),
      }).service.crearIncidencia(create),
    ).rejects.toMatchObject({ code: 'SOPORTE_CLASIFICACION_INACTIVA' });
    await expect(
      services({
        insertarIncidencia: vi.fn().mockRejectedValue({ number: 2627 }),
      }).service.crearIncidencia(create),
    ).rejects.toMatchObject({ code: 'SOPORTE_INCIDENCIA_CODIGO_DUPLICADO', status: 409 });
  });
  it('hereda la criticidad mas cercana y evita ciclos', async () => {
    const inherited = services({
      unidadCriticidad: vi
        .fn()
        .mockResolvedValueOnce([{ unidadId: 9, unidadPadreId: 8, criticidadConfigurada: null }])
        .mockResolvedValueOnce([
          { unidadId: 8, unidadPadreId: null, criticidadConfigurada: 'ALTA' },
        ]),
    });
    await inherited.service.crearIncidencia(create);
    expect(inherited.prioridad.resolverCalculada).toHaveBeenCalledWith({}, 'ALTA', 'ALTO', 'ALTA');
    const cyclic = services({
      unidadCriticidad: vi
        .fn()
        .mockResolvedValue([{ unidadId: 9, unidadPadreId: 9, criticidadConfigurada: null }]),
    });
    await expect(cyclic.service.crearIncidencia(create)).rejects.toMatchObject({
      code: 'SOPORTE_UNIDAD_CICLICA',
    });
  });
  it('aplica transiciones, motivo de anulacion y conflicto de secuencia', async () => {
    const { repository, service } = services();
    await expect(service.cambiarEstado(11, 'EN_ATENCION', null, null, 1)).resolves.toMatchObject({
      secuencia: 2,
    });
    expect(repository.insertarEstado).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        estadoAnterior: 'REGISTRADA',
        estadoNuevo: 'EN_ATENCION',
        secuencia: 2,
      }),
    );
    await expect(service.cambiarEstado(11, 'ANULADA', ' ', null, 1)).rejects.toMatchObject({
      code: 'SOPORTE_MOTIVO_ANULACION_REQUERIDO',
    });
    await expect(
      services({
        cadenaEstados: vi.fn().mockResolvedValue([{ secuencia: 2, estadoNuevo: 'EN_ATENCION' }]),
      }).service.cambiarEstado(11, 'RESUELTA', null, null, 1),
    ).rejects.toMatchObject({ code: 'SOPORTE_ESTADO_CONFLICTO', status: 409 });
  });

  it('actualiza impacto con una sola transaccion y CALCULADA usando el mismo runner', async () => {
    const { repository, prioridad, service } = services();
    transaction.mockClear();
    await expect(
      service.actualizarImpactoSeveridad(11, {
        impacto: 'ALTO',
        severidad: 'BAJA',
        version: version.toString('base64url'),
      }),
    ).resolves.toEqual({ incidenciaId: 11, version: versionActualizada.toString('base64url') });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(repository.bloquearIncidencia).toHaveBeenCalledWith({}, 11);
    expect(repository.actualizarImpactoSeveridad).toHaveBeenCalledWith(
      {},
      11,
      version,
      'ALTO',
      'BAJA',
    );
    expect(repository.cadenaDeterminaciones).toHaveBeenCalledWith({}, 11);
    expect(repository.insertarDeterminacion).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ incidenciaId: 11, secuencia: 1, impactoSnapshot: 'ALTO' }),
    );
    expect(prioridad.resolverCalculada).toHaveBeenCalledWith({}, 'NORMAL', 'ALTO', 'BAJA');
  });

  it('acepta no-op con version vigente sin actualizar ni insertar CALCULADA', async () => {
    const { repository, prioridad, service } = services();
    await expect(
      service.actualizarImpactoSeveridad(11, {
        impacto: 'BAJO',
        severidad: 'BAJA',
        version: version.toString('base64url'),
      }),
    ).resolves.toEqual({ incidenciaId: 11, version: version.toString('base64url') });
    expect(repository.actualizarImpactoSeveridad).not.toHaveBeenCalled();
    expect(repository.insertarDeterminacion).not.toHaveBeenCalled();
    expect(prioridad.resolverCalculada).not.toHaveBeenCalled();
  });

  it('rechaza una Incidencia terminal despues de validar ROWVERSION y antes de no-op', async () => {
    const { repository, prioridad, service } = services({
      cadenaEstados: vi.fn().mockResolvedValue([{ secuencia: 2, estadoNuevo: 'CERRADA' }]),
    });
    await expect(
      service.actualizarImpactoSeveridad(11, {
        impacto: 'BAJO',
        severidad: 'BAJA',
        version: version.toString('base64url'),
      }),
    ).rejects.toMatchObject({ code: 'SOPORTE_INCIDENCIA_TERMINAL_NO_EDITABLE', status: 409 });
    expect(repository.actualizarImpactoSeveridad).not.toHaveBeenCalled();
    expect(repository.insertarDeterminacion).not.toHaveBeenCalled();
    expect(prioridad.resolverCalculada).not.toHaveBeenCalled();
  });

  it('identifica Bien con una transaccion sin afectar Estado ni Prioridad', async () => {
    const { repository, prioridad, service } = services();
    transaction.mockClear();
    await expect(
      service.identificarBien(11, { bienTecnologicoId: 7, version: version.toString('base64url') }),
    ).resolves.toEqual({ incidenciaId: 11, version: versionActualizada.toString('base64url') });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(repository.bloquearIncidencia).toHaveBeenCalledWith({}, 11);
    expect(repository.bienExiste).toHaveBeenCalledWith({}, 7);
    expect(repository.actualizarBienTecnologico).toHaveBeenCalledWith({}, 11, version, 7);
    expect(repository.insertarEstado).not.toHaveBeenCalled();
    expect(repository.insertarDeterminacion).not.toHaveBeenCalled();
    expect(prioridad.resolverCalculada).not.toHaveBeenCalled();
  });

  it('prioriza version y terminalidad antes del no-op de Bien', async () => {
    const noOp = services({
      bloquearIncidencia: vi.fn().mockResolvedValue([
        {
          incidenciaId: 11,
          solicitudSoporteId: 4,
          bienTecnologicoId: 7,
          rowVersion: version,
        },
      ]),
    });
    await expect(
      noOp.service.identificarBien(11, {
        bienTecnologicoId: 7,
        version: version.toString('base64url'),
      }),
    ).resolves.toEqual({ incidenciaId: 11, version: version.toString('base64url') });
    expect(noOp.repository.actualizarBienTecnologico).not.toHaveBeenCalled();
    await expect(
      noOp.service.identificarBien(11, {
        bienTecnologicoId: 7,
        version: Buffer.alloc(8, 9).toString('base64url'),
      }),
    ).rejects.toMatchObject({ code: 'SOPORTE_INCIDENCIA_VERSION_CONFLICTO', status: 409 });

    const terminal = services({
      bloquearIncidencia: vi
        .fn()
        .mockResolvedValue([
          { incidenciaId: 11, solicitudSoporteId: 4, bienTecnologicoId: 7, rowVersion: version },
        ]),
      cadenaEstados: vi.fn().mockResolvedValue([{ secuencia: 2, estadoNuevo: 'CERRADA' }]),
    });
    await expect(
      terminal.service.identificarBien(11, {
        bienTecnologicoId: 7,
        version: version.toString('base64url'),
      }),
    ).rejects.toMatchObject({
      code: 'SOPORTE_INCIDENCIA_TERMINAL_BIEN_NO_MODIFICABLE',
      status: 409,
    });
    expect(terminal.repository.actualizarBienTecnologico).not.toHaveBeenCalled();
  });

  it('registra AJUSTE_MANUAL aun cuando la prioridad coincide con la actual', async () => {
    const { repository, prioridad, service } = services({
      cadenaDeterminaciones: vi.fn().mockResolvedValue([{ secuencia: 4 }]),
    });
    transaction.mockClear();
    await expect(
      service.ajustarPrioridadManual(11, {
        prioridad: 'MEDIA',
        motivo: '  Impacto operativo excepcional.  ',
        secuenciaPrioridadEsperada: 4,
      }),
    ).resolves.toEqual({
      determinacionPrioridadId: 18,
      secuencia: 5,
      fecha: '2026-01-02T00:00:00.000Z',
    });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(repository.bloquearIncidencia).toHaveBeenCalledWith({}, 11);
    expect(repository.cadenaEstados).toHaveBeenCalledWith({}, 11);
    expect(repository.bloquearSolicitud).toHaveBeenCalledWith({}, 4);
    expect(repository.cadenaDeterminaciones).toHaveBeenCalledWith({}, 11);
    expect(repository.insertarAjusteManual).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        incidenciaId: 11,
        secuencia: 5,
        criticidadSnapshot: 'NORMAL',
        impactoSnapshot: 'BAJO',
        severidadSnapshot: 'BAJA',
        prioridadSnapshot: 'MEDIA',
        motivoAjuste: 'Impacto operativo excepcional.',
      }),
    );
    expect(repository.insertarDeterminacion).not.toHaveBeenCalled();
    expect(prioridad.resolverCalculada).not.toHaveBeenCalled();
  });

  it('rechaza motivo manual vacio antes de abrir la transaccion', async () => {
    for (const motivo of [null, '', '   ']) {
      const { repository, service } = services();
      transaction.mockClear();
      expect(() =>
        service.ajustarPrioridadManual(11, {
          prioridad: 'ALTA',
          motivo,
          secuenciaPrioridadEsperada: 1,
        }),
      ).toThrowError(
        expect.objectContaining({
          code: 'SOPORTE_MOTIVO_AJUSTE_PRIORIDAD_REQUERIDO',
          status: 422,
          message: 'El motivo del ajuste manual de prioridad es obligatorio.',
        }),
      );
      expect(transaction).not.toHaveBeenCalled();
      expect(repository.insertarAjusteManual).not.toHaveBeenCalled();
    }
  });

  it('rechaza terminales y conflictos de secuencia sin insertar ajuste manual', async () => {
    const terminal = services({
      cadenaEstados: vi.fn().mockResolvedValue([{ secuencia: 2, estadoNuevo: 'CERRADA' }]),
    });
    await expect(
      terminal.service.ajustarPrioridadManual(11, {
        prioridad: 'ALTA',
        motivo: 'Motivo',
        secuenciaPrioridadEsperada: 1,
      }),
    ).rejects.toMatchObject({
      code: 'SOPORTE_INCIDENCIA_TERMINAL_PRIORIDAD_NO_AJUSTABLE',
      status: 409,
      message: 'No se puede ajustar manualmente la prioridad de una incidencia en estado terminal.',
    });
    expect(terminal.repository.cadenaDeterminaciones).not.toHaveBeenCalled();
    expect(terminal.repository.insertarAjusteManual).not.toHaveBeenCalled();

    const conflict = services({
      cadenaDeterminaciones: vi.fn().mockResolvedValue([{ secuencia: 2 }]),
    });
    await expect(
      conflict.service.ajustarPrioridadManual(11, {
        prioridad: 'ALTA',
        motivo: 'Motivo',
        secuenciaPrioridadEsperada: 1,
      }),
    ).rejects.toMatchObject({
      code: 'SOPORTE_PRIORIDAD_CONFLICTO',
      status: 409,
      message: 'La prioridad de la incidencia fue modificada por otra operación.',
    });
    expect(conflict.repository.insertarAjusteManual).not.toHaveBeenCalled();
  });
});

describe('Resolucion transaccional de Prioridad', () => {
  it('bloquea Politica ACTIVA y Regla exacta', async () => {
    const repository = {
      activaBloqueada: vi.fn().mockResolvedValue([{ politicaId: 5 }]),
      reglaActivaBloqueada: vi
        .fn()
        .mockResolvedValue([{ reglaId: 6, prioridadResultante: 'CRITICA' }]),
    };
    const service = new ResolucionPrioridadService(
      repository as unknown as PoliticaPrioridadRepository,
    );
    await expect(
      service.resolverCalculada({} as never, 'CRITICA', 'ALTO', 'ALTA'),
    ).resolves.toEqual({ politicaId: 5, reglaId: 6, prioridadResultante: 'CRITICA' });
  });
  it('rechaza una Politica ACTIVA sin Regla exacta', async () => {
    const repository = {
      activaBloqueada: vi.fn().mockResolvedValue([{ politicaId: 5 }]),
      reglaActivaBloqueada: vi.fn().mockResolvedValue([]),
    };
    const service = new ResolucionPrioridadService(
      repository as unknown as PoliticaPrioridadRepository,
    );
    await expect(
      service.resolverCalculada({} as never, 'NORMAL', 'BAJO', 'BAJA'),
    ).rejects.toMatchObject({ code: 'PRIORIDAD_REGLA_ACTIVA_REQUERIDA', status: 422 });
  });
});

describe('Read model de Incidencia', () => {
  it('normaliza consulta y delega filtros al repositorio', async () => {
    const { repository, service } = services();
    repository.listarReadModel.mockResolvedValueOnce([
      {
        incidenciaId: 11,
        codigo: 'INC-0000000011',
        solicitudSoporteId: 4,
        clasificacionIncidenciaId: 3,
        clasificacionCodigo: 'HW',
        clasificacionNombre: 'Hardware',
        unidadSolicitanteId: 9,
        unidadSolicitanteNombre: 'Unidad',
        estadoActual: 'REGISTRADA',
        secuenciaEstadoActual: 1,
        prioridadActual: 'MEDIA',
        secuenciaPrioridadActual: 1,
        tipoDeterminacionPrioridadActual: 'CALCULADA',
        rowVersion: version,
        total: 1,
      },
    ]);
    await expect(service.listar({ q: '  INC-11  ', page: 0, pageSize: 0 })).resolves.toMatchObject({
      pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      items: [{ incidenciaId: 11, estadoActual: 'REGISTRADA', prioridadActual: 'MEDIA' }],
    });
    expect(repository.listarReadModel).toHaveBeenCalledWith({ page: 1, pageSize: 25, q: 'INC-11' });
  });

  it('rechaza detalle inexistente con el error de Incidencia existente', async () => {
    const { service } = services();
    await expect(service.obtenerPorId(404)).rejects.toMatchObject({
      code: 'SOPORTE_INCIDENCIA_NO_ENCONTRADA',
      status: 404,
    });
  });
});
