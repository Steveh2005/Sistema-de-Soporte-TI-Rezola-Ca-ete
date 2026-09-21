import { describe, expect, it, vi } from 'vitest';
import { httpPost } from './http-client';

describe('http-client', () => {
  it('preserva el código y mensaje del sobre de error contractual', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code: 'ORGANIZACION_ALIAS_DUPLICADO',
              message: 'El alias ya existe.',
            },
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    await expect(
      httpPost('/api/v1/unidades-organizacionales/1/aliases', { alias: 'Anterior' }),
    ).rejects.toEqual(
      expect.objectContaining({
        status: 409,
        code: 'ORGANIZACION_ALIAS_DUPLICADO',
        message: 'El alias ya existe.',
      }),
    );
  });
});
