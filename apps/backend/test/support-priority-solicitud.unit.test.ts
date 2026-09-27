import { describe, expect, it, vi } from 'vitest';
import { IncidenciaService } from '../src/modules/soporte/application/incidencia.service';
import {
  SolicitudService,
  type RegistrarSolicitud,
} from '../src/modules/soporte/application/solicitud.service';
import { SolicitudRepository } from '../src/modules/soporte/infrastructure/persistence/solicitud.repository';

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
    codigoAsignado: 'INC-ASIGNADO-1',
    clasificacionIncidenciaId: 8,
    problema: 'No inicia.',
    impacto: 'ALTO',
    severidad: 'ALTA',
  },
};

function service(overrides: Record<string, unknown> = {}) {
  const repository = {
    insertar: vi.fn().mockResolvedValue([{ solicitudId: 12, rowVersion: Buffer.alloc(8, 1) }]),
  };
  const incidencias = {
    crearIncidenciaEnTransaccion: vi
      .fn()
      .mockResolvedValue({ incidenciaId: 34, version: 'AQEBAQEBAQE' }),
    crearIncidenciaConCodigoAsignado: vi.fn(),
    ...overrides,
  };
  return {
    repository,
    incidencias,
    service: new SolicitudService(
      database as never,
      repository as unknown as SolicitudRepository,
      incidencias as unknown as IncidenciaService,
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
      expect.objectContaining({ solicitudSoporteId: 12, codigoAsignado: 'INC-ASIGNADO-1' }),
    );
    expect(incidencias.crearIncidenciaConCodigoAsignado).not.toHaveBeenCalled();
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
