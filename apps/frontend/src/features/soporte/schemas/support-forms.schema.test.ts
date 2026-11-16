import { describe, expect, it } from 'vitest';
import { incidenciaFormSchema, solicitudFormSchema, solicitudInput } from './support-forms.schema';

const validValues = {
  referenciasExternas: '',
  asunto: ' Falla de red ',
  descripcion: ' Sin conectividad ',
  unidadSolicitanteId: 5,
  personaSolicitanteId: null,
  remitenteSnapshot: '',
  observaciones: '',
  primeraIncidencia: {
    clasificacionIncidenciaId: 2,
    bienTecnologicoId: null,
    referenciaOriginalBien: '',
    problema: ' Sin acceso ',
    impacto: 'MEDIO' as const,
    severidad: 'ALTA' as const,
    observaciones: '',
  },
};

describe('formularios de Soporte', () => {
  it('rechaza Solicitud e Incidencia sin campos obligatorios', () => {
    expect(solicitudFormSchema.safeParse({ ...validValues, asunto: '' }).success).toBe(false);
    expect(
      incidenciaFormSchema.safeParse({ ...validValues.primeraIncidencia, problema: '' }).success,
    ).toBe(false);
  });

  it('mapea vacíos opcionales a null usando el contrato generado', () => {
    const parsed = solicitudFormSchema.parse(validValues);
    expect(solicitudInput(parsed)).toEqual({
      referenciasExternas: null,
      asunto: 'Falla de red',
      descripcion: 'Sin conectividad',
      unidadSolicitanteId: 5,
      personaSolicitanteId: null,
      remitenteSnapshot: null,
      observaciones: null,
      primeraIncidencia: {
        clasificacionIncidenciaId: 2,
        bienTecnologicoId: null,
        referenciaOriginalBien: null,
        problema: 'Sin conectividad',
        impacto: 'MEDIO',
        severidad: 'ALTA',
        observaciones: null,
      },
    });
  });
});
