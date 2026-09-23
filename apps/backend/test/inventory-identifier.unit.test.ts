import { describe, expect, it } from 'vitest';
import { requiredText } from '../src/modules/inventario/domain/inventario.values';

describe('Identificadores de Bien: normalización v1', () => {
  it('recorta exclusivamente extremos y conserva espacios internos, mayúsculas y acentos', () => {
    expect(requiredText('  Serie  ÁB  01  ', 'valor')).toBe('Serie  ÁB  01');
  });

  it('rechaza un valor vacío después del trim exterior', () => {
    expect(() => requiredText(' \t ', 'valor')).toThrow('no puede estar vacío');
  });
});
