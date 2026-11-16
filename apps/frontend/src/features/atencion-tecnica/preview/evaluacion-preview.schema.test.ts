import { describe, expect, it } from 'vitest';
import { evaluacionPreviewSchema, ejemploEvaluacion } from './evaluacion-preview.schema';

describe('validación de la vista de prueba de evaluación', () => {
  it('permite varias causales sin inferirlas de la fundamentación', () => {
    expect(evaluacionPreviewSchema.parse(ejemploEvaluacion).causas).toEqual([
      'SINIESTRO',
      'CHATARRA',
    ]);
  });
  it.each([
    { incidencia: '' },
    { fundamentacion: '   ' },
    { causas: [] },
    { causas: ['OTROS'], otros: ' ' },
    { causas: ['NO_APROBADA'] },
    { estadoTecnico: 'NUEVO' },
  ])('rechaza datos incompletos o fuera del modelo: %j', (change) => {
    expect(evaluacionPreviewSchema.safeParse({ ...ejemploEvaluacion, ...change }).success).toBe(
      false,
    );
  });
  it('exige y conserva la descripción de Otros', () => {
    expect(
      evaluacionPreviewSchema.parse({
        ...ejemploEvaluacion,
        causas: ['OTROS'],
        otros: ' Daño descrito ',
      }).otros,
    ).toBe('Daño descrito');
  });
  it.each(['RECUPERAR', 'REASIGNAR'])('acepta la recomendación %s', (recomendacion) => {
    expect(evaluacionPreviewSchema.safeParse({ ...ejemploEvaluacion, recomendacion }).success).toBe(
      true,
    );
  });
});
