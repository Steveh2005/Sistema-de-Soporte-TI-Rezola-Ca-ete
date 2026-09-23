import { describe, expect, it } from 'vitest';
import {
  decodeVersion,
  encodeVersion,
  requiredText,
} from '../src/modules/inventario/domain/inventario.values';

describe('Inventario domain values', () => {
  it('codifica y decodifica ROWVERSION como Base64URL opaca de ocho bytes', () => {
    const version = Buffer.from([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(decodeVersion(encodeVersion(version))).toEqual(version);
  });

  it('rechaza versiones opacas malformadas o con longitud distinta', () => {
    expect(() => decodeVersion('not-a-rowversion')).toThrow('no es válida');
    expect(() => decodeVersion(Buffer.from([1, 2, 3]).toString('base64url'))).toThrow(
      'no es válida',
    );
  });

  it('normaliza el texto requerido y rechaza texto vacío', () => {
    expect(requiredText('  Bien tecnológico  ', 'descripcionInstitucional')).toBe(
      'Bien tecnológico',
    );
    expect(() => requiredText('  ', 'descripcionInstitucional')).toThrow('no puede estar vacío');
  });
});
