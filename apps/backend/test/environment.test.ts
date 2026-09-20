import { describe, expect, it } from 'vitest';
import { createDatabaseOptions } from '../src/config/database.config';
import { validateEnvironment } from '../src/config/environment';

describe('configuración', () => {
  it('aplica valores seguros por defecto', () => {
    const environment = validateEnvironment({});
    expect(environment.PORT).toBe(3000);
    expect(environment.SQL_ENCRYPT).toBe(true);
    expect(environment.SQL_TRUST_SERVER_CERTIFICATE).toBe(false);
  });

  it('mantiene synchronize deshabilitado', () => {
    const environment = validateEnvironment({ SQL_SERVER: 'localhost', SQL_DATABASE: 'test' });
    expect(createDatabaseOptions(environment).synchronize).toBe(false);
  });

  it('rechaza credenciales SQL incompletas', () => {
    expect(() => validateEnvironment({ SQL_USER: 'usuario' })).toThrow();
  });
});
