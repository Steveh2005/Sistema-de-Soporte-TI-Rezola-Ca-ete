import { describe, expect, it } from 'vitest';
import { normalizarNombrePersona } from '../src/modules/seguridad/domain/normalizar-nombre-persona';

describe('normalizarNombrePersona', () => {
  it.each([
    ['stive alonso', 'Stive Alonso'],
    ['AYLLON HUARI', 'Ayllon Huari'],
    ['  juan   carlos  ', 'Juan Carlos'],
    ['maría josé peña', 'María José Peña'],
  ])('normaliza %s antes de persistir', (input, expected) => {
    expect(normalizarNombrePersona(input)).toBe(expected);
  });
});
