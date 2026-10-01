import { describe, expect, it, vi } from 'vitest';
import { IncidenciaService } from '../src/modules/soporte/application/incidencia.service';
import {
  SolicitudService,
  type RegistrarSolicitud,
} from '../src/modules/soporte/application/solicitud.service';
import { SolicitudRepository } from '../src/modules/soporte/infrastructure/persistence/solicitud.repository';
import { IncidenciaRepository } from '../src/modules/soporte/infrastructure/persistence/incidencia.repository';

const transaction = vi.fn(<T>(work: (runner: object) => Promise<T>) => work({}));
const database = { transaction };
const input: RegistrarSolicitud = {
  referenciasExternas: 'Mesa de partes 123',
  asunto: ' Equipo sin servicio ',
  descripcion: ' No inicia. ',
  unidadSolicitanteId: 4,
  personaSolicitanteId: null,
  remitenteSnapshot: 'Operador',
  observaciones: null,
  primeraIncidencia: {
    clasificacionIncidenciaId: 8,
    problema: 'No inicia.',
    impacto: 'ALTO',
    severidad: 'ALTA',
  },
};

function service(overrides: Record<string, unknown> = {}) {
  const repository = {
    listarReadModel: vi.fn().mockResolvedValue([]),
    obtenerReadModel: vi.fn().mockResolvedValue([]),
    insertar: vi.fn().mockResolvedValue([{ solicitudId: 12, rowVersion: Buffer.alloc(8, 1) }]),
    bloquear: vi
      .fn()
      .mockResolvedValue([
        { solicitudId: 12, unidadSolicitanteId: 4, rowVersion: Buffer.alloc(8, 1) },
      ]),
    actualizarUnidad: vi.fn().mockResolvedValue([{ rowVersion: Buffer.alloc(8, 2) }]),
  };
  const incidenciaRepository = {
    listarReadModelPorSolicitud: vi.fn().mockResolvedValue([]),
    bloquearIncidenciasPorSolicitud: vi.fn().mockResolvedValue([
      { incidenciaId: 21, impacto: 'MEDIO', severidad: 'ALTA' },
      { incidenciaId: 22, impacto: 'BAJO', severidad: 'BAJA' },
      { incidenciaId: 23, impacto: 'ALTO', severidad: 'ALTA' },
    ]),
    cadenaEstados: vi
      .fn()
      .mockResolvedValueOnce([{ estadoNuevo: 'REGISTRADA' }])
      .mockResolvedValueOnce([{ estadoNuevo: 'EN_ATENCION' }])
      .mockResolvedValueOnce([{ estadoNuevo: 'CERRADA' }]),
  };
  const incidencias = {
    crearIncidenciaEnTransaccion: vi
      .fn()
      .mockResolvedValue({ incidenciaId: 34, version: 'AQEBAQEBAQE' }),
    insertarNuevaDeterminacionCalculada: vi.fn().mockResolvedValue({}),
    ...overrides,
  };
  return {
    repository,
    incidenciaRepository,
    incidencias,
    service: new SolicitudService(
      database as never,
      repository as unknown as SolicitudRepository,
      incidencias as unknown as IncidenciaService,
      incidenciaRepository as unknown as IncidenciaRepository,
    ),
  };
}

describe('Registrar Solicitud con primera Incidencia', () => {
  it('abre una sola transaccion y reutiliza el mismo runner para Solicitud e Incidencia', async () => {
    const { repository, incidencias, service: solicitud } = service();
    transaction.mockClear();
    const runner = {};
    transaction.mockImplementationOnce((work) => work(runner));

    await expect(solicitud.registrarSolicitud(input)).resolves.toEqual({
      solicitudId: 12,
      incidenciaId: 34,
    });

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(repository.insertar).toHaveBeenCalledWith(
      runner,
      expect.objectContaining({ asunto: 'Equipo sin servicio', descripcion: 'No inicia.' }),
    );
    expect(incidencias.crearIncidenciaEnTransaccion).toHaveBeenCalledWith(
      runner,
      expect.objectContaining({ solicitudSoporteId: 12 }),
    );
  });

  it('propaga el error de Incidencia al caller de la transaccion exterior', async () => {
    const failure = { code: 'SOPORTE_CLASIFICACION_INACTIVA', status: 422 };
    const { service: solicitud } = service({
      crearIncidenciaEnTransaccion: vi.fn().mockRejectedValue(failure),
    });
    transaction.mockClear();

    await expect(solicitud.registrarSolicitud(input)).rejects.toEqual(failure);
    expect(transaction).toHaveBeenCalledTimes(1);
  });
});

describe('Cambio de Unidad de Solicitud', () => {
  const version = Buffer.alloc(8, 1).toString('base64url');

  it('usa una transaccion, procesa Incidencias en orden y omite terminales', async () => {
    const { repository, incidenciaRepository, incidencias, service: solicitud } = service();
    transaction.mockClear();
    const runner = {};
    transaction.mockImplementationOnce((work) => work(runner));

    await expect(
      solicitud.actualizarUnidad(12, { unidadSolicitanteId: 9, version }),
    ).resolves.toEqual({ solicitudId: 12, version: Buffer.alloc(8, 2).toString('base64url') });

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(repository.bloquear).toHaveBeenCalledWith(runner, 12);
    expect(incidenciaRepository.bloquearIncidenciasPorSolicitud).toHaveBeenCalledWith(runner, 12);
    expect(incidenciaRepository.cadenaEstados.mock.calls.map((call) => call[1])).toEqual([
      21, 22, 23,
    ]);
    expect(repository.actualizarUnidad).toHaveBeenCalledWith(runner, 12, Buffer.alloc(8, 1), 9);
    expect(incidencias.insertarNuevaDeterminacionCalculada).toHaveBeenCalledTimes(2);
    expect(incidencias.insertarNuevaDeterminacionCalculada).toHaveBeenNthCalledWith(
      1,
      runner,
      21,
      'MEDIO',
      'ALTA',
      9,
    );
    expect(incidencias.insertarNuevaDeterminacionCalculada).toHaveBeenNthCalledWith(
      2,
      runner,
      22,
      'BAJO',
      'BAJA',
      9,
    );
  });

  it('acepta misma Unidad como no-op solo despues de validar ROWVERSION', async () => {
    const { repository, incidenciaRepository, incidencias, service: solicitud } = service();
    await expect(
      solicitud.actualizarUnidad(12, { unidadSolicitanteId: 4, version }),
    ).resolves.toEqual({ solicitudId: 12, version });
    expect(incidenciaRepository.bloquearIncidenciasPorSolicitud).not.toHaveBeenCalled();
    expect(repository.actualizarUnidad).not.toHaveBeenCalled();
    expect(incidencias.insertarNuevaDeterminacionCalculada).not.toHaveBeenCalled();

    await expect(
      solicitud.actualizarUnidad(12, {
        unidadSolicitanteId: 4,
        version: Buffer.alloc(8, 9).toString('base64url'),
      }),
    ).rejects.toMatchObject({
      code: 'SOPORTE_SOLICITUD_VERSION_CONFLICTO',
      status: 409,
      message: 'La solicitud fue modificada por otra operación.',
    });
  });

  it('rechaza una Solicitud sin Incidencias antes de actualizarla', async () => {
    const { repository, incidenciaRepository, service: solicitud } = service();
    incidenciaRepository.bloquearIncidenciasPorSolicitud.mockResolvedValueOnce([]);
    await expect(
      solicitud.actualizarUnidad(12, { unidadSolicitanteId: 9, version }),
    ).rejects.toMatchObject({ code: 'SOPORTE_SOLICITUD_SIN_INCIDENCIAS', status: 409 });
    expect(repository.actualizarUnidad).not.toHaveBeenCalled();
  });
});

describe('Read model de Solicitud', () => {
  it('normaliza paginacion, delega el listado y conserva el shape comun', async () => {
    const { repository, service: solicitud } = service();
    repository.listarReadModel.mockResolvedValueOnce([
      {
        solicitudId: 12,
        fechaRecepcion: new Date('2026-01-01T00:00:00Z'),
        unidadSolicitanteId: 4,
        unidadSolicitanteNombre: 'Unidad',
        rowVersion: Buffer.alloc(8, 1),
        cantidadIncidencias: 2,
        total: 1,
      },
    ]);
    await expect(solicitud.listar({ page: 0, pageSize: 0 })).resolves.toMatchObject({
      pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      items: [{ solicitudId: 12, unidadSolicitante: { unidadId: 4, nombre: 'Unidad' } }],
    });
    expect(repository.listarReadModel).toHaveBeenCalledWith({ page: 1, pageSize: 25 });
  });

  it('rechaza detalle inexistente con el error semantico existente', async () => {
    const { service: solicitud } = service();
    await expect(solicitud.obtenerDetalle(404)).rejects.toMatchObject({
      code: 'SOPORTE_SOLICITUD_NO_ENCONTRADA',
      status: 404,
    });
  });
});
