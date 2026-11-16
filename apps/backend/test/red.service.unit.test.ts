import { describe, expect, it, vi } from 'vitest';
import { RedError, RedService } from '../src/modules/red/application/red.service';

describe('RedService - direcciones IP', () => {
  it('convierte la red IPv4 a BINARY(16) de forma explícita al crear una subred', async () => {
    const query = vi.fn(async (...[statement]: [string, unknown[]?]) => {
      if (statement.includes('INSERT red.subred_ip')) return [{ id: 9, rv: Buffer.alloc(8, 1) }];
      return [];
    });
    const service = new RedService({
      transaction: async (operation: (runner: { query: typeof query }) => unknown) =>
        operation({ query }),
    } as never);

    await expect(
      service.crearSubred(7, {
        vlanId: 1,
        familia: 'IPV4',
        direccionRed: '10.250.10.0',
        prefijo: 24,
      }),
    ).resolves.toMatchObject({ subredIpId: 9 });
    expect(query.mock.calls[0]?.[0]).toContain('CONVERT(BINARY(16),@2,1)');
    expect(query.mock.calls[0]?.[1]?.[2]).toBe('0x0000000000000000000000000afa0a00');
  });

  it('rechaza una subred inexistente antes de intentar insertar', async () => {
    const query = vi.fn().mockResolvedValue([]);
    const service = new RedService({
      transaction: async (operation: (runner: { query: typeof query }) => unknown) =>
        operation({ query }),
    } as never);

    await expect(
      service.crearDireccion(7, { subredIpId: 99, direccion: '10.0.0.10' }),
    ).rejects.toMatchObject<Partial<RedError>>({ code: 'RED_SUBRED_NO_ENCONTRADA', status: 404 });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('registra una IP IPv4 dentro de la subred y el pool activo', async () => {
    const red = Buffer.from([...Array(12).fill(0), 10, 20, 30, 0]);
    const inicio = Buffer.from([...Array(12).fill(0), 10, 20, 30, 10]);
    const fin = Buffer.from([...Array(12).fill(0), 10, 20, 30, 20]);
    const rowVersion = Buffer.alloc(8, 1);
    const query = vi.fn(async (sql: string) => {
      if (sql.includes('FROM red.subred_ip')) return [{ familia: 'IPV4', red, prefijo: 24 }];
      if (sql.includes('FROM red.pool_direccion_ip'))
        return [{ sid: 3, inicio, fin, estado: 'ACTIVO' }];
      if (sql.includes('SELECT 1 FROM red.direccion_ip')) return [];
      if (sql.includes('INSERT red.direccion_ip')) return [{ id: 12, rv: rowVersion }];
      return [];
    });
    const service = new RedService({
      transaction: async (operation: (runner: { query: typeof query }) => unknown) =>
        operation({ query }),
    } as never);

    await expect(
      service.crearDireccion(7, {
        subredIpId: 3,
        poolDireccionIpId: 4,
        direccion: '10.20.30.15',
        proposito: 'E2E_TEST',
      }),
    ).resolves.toMatchObject({ direccionIpId: 12 });
  });

  it('rechaza una IP fuera del rango del pool sin insertar', async () => {
    const red = Buffer.from([...Array(12).fill(0), 10, 20, 30, 0]);
    const inicio = Buffer.from([...Array(12).fill(0), 10, 20, 30, 10]);
    const fin = Buffer.from([...Array(12).fill(0), 10, 20, 30, 20]);
    const query = vi.fn(async (sql: string) => {
      if (sql.includes('FROM red.subred_ip')) return [{ familia: 'IPV4', red, prefijo: 24 }];
      if (sql.includes('FROM red.pool_direccion_ip'))
        return [{ sid: 3, inicio, fin, estado: 'ACTIVO' }];
      return [];
    });
    const service = new RedService({
      transaction: async (operation: (runner: { query: typeof query }) => unknown) =>
        operation({ query }),
    } as never);

    await expect(
      service.crearDireccion(7, { subredIpId: 3, poolDireccionIpId: 4, direccion: '10.20.30.21' }),
    ).rejects.toMatchObject<Partial<RedError>>({ code: 'RED_DIRECCION_FUERA_POOL', status: 422 });
    expect(query.mock.calls.some(([sql]) => String(sql).includes('INSERT red.direccion_ip'))).toBe(
      false,
    );
  });
});
