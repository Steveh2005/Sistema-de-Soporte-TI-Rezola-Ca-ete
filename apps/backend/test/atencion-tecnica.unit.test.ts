import { describe, expect, it, vi } from 'vitest';
import { AtencionTecnicaService } from '../src/modules/atencion-tecnica/application/atencion-tecnica.service';

function serviceWithQueries(responses: unknown[][]) {
  const query = vi.fn();
  for (const response of responses) query.mockResolvedValueOnce(response);
  const runner = { query };
  return {
    query,
    service: new AtencionTecnicaService({
      transaction: (work: (r: typeof runner) => unknown) => work(runner),
    } as never),
  };
}

describe('M05 atención técnica', () => {
  it('exige Incidencia para crear una Evaluación', async () => {
    const { query, service } = serviceWithQueries([[{ ok: 1 }]]);

    await expect(service.crear(7, 8, { bienId: 9, subtipo: 'EVALUACION' })).rejects.toMatchObject({
      code: 'INCIDENCIA_REQUERIDA',
      status: 422,
    });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('rechaza una Incidencia que pertenece a otro Bien', async () => {
    const { query, service } = serviceWithQueries([[{ ok: 1 }], [{ bienId: 10 }]]);

    await expect(
      service.crear(7, 8, { bienId: 9, incidenciaId: 11, subtipo: 'MANTENIMIENTO' }),
    ).rejects.toMatchObject({ code: 'CONTEXTO_INCOHERENTE', status: 422 });
    expect(query).toHaveBeenCalledTimes(2);
  });
});
