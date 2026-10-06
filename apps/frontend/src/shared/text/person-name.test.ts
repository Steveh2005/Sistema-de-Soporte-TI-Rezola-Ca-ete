import { describe, expect, it } from 'vitest';
import { formatPersonFullName, normalizePersonName } from './person-name';

describe('normalización de nombres de persona', () => {
  it.each([
    ['stive alonso', 'Stive Alonso'],
    ['AYLLON HUARI', 'Ayllon Huari'],
    ['  juan   carlos  ', 'Juan Carlos'],
    ['maría josé peña', 'María José Peña'],
  ])('normaliza %s', (input, expected) => {
    expect(normalizePersonName(input)).toBe(expected);
  });

  it('compone nombres y apellidos antiguos sin alterar otros identificadores', () => {
    expect(formatPersonFullName('stive alonso', 'AYLLON HUARI')).toBe('Stive Alonso Ayllon Huari');
  });
});
