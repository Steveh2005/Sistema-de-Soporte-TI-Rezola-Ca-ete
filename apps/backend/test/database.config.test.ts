import { describe, expect, it } from 'vitest';
import { createDatabaseOptions } from '../src/config/database.config';

describe('createDatabaseOptions', () => {
  it('preserva instantes JavaScript como UTC al parametrizarlos para SQL Server', () => {
    const options = createDatabaseOptions({
      NODE_ENV: 'test',
      PORT: 3000,
      SQL_SERVER: 'localhost',
      SQL_PORT: 1433,
      SQL_DATABASE: 'rezola_test',
      SQL_USER: 'runtime',
      SQL_PASSWORD: 'not-a-secret',
      SQL_ENCRYPT: true,
      SQL_TRUST_SERVER_CERTIFICATE: false,
      DATABASE_SKIP_INITIALIZATION: false,
      APP_NAME: 'REZOLA_SOPORTE_TI',
      TEMP_PASSWORD_EXPIRATION_HOURS: 24,
      FICHAS_PEDIDO_MAX_FILE_BYTES: 10485760,
      FICHAS_PEDIDO_STORAGE_PATH: '.data/fichas-pedido',
    });

    expect(options.type).toBe('mssql');
    expect((options as unknown as { options?: Record<string, unknown> }).options).toMatchObject({
      useUTC: true,
    });
  });
});
