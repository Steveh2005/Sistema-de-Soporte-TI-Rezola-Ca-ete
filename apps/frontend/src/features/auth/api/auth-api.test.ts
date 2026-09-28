import { afterEach, describe, expect, it, vi } from 'vitest';
import { logout } from './auth-api';

describe('logout', () => {
  afterEach(() => vi.restoreAllMocks());

  it('renueva CSRF antes de revocar una sesión restaurada', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ csrfToken: 'csrf-logout' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await logout();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/auth/csrf');
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/auth/logout');
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      method: 'POST',
      headers: expect.objectContaining({ 'X-CSRF-Token': 'csrf-logout' }),
    });
  });
});
