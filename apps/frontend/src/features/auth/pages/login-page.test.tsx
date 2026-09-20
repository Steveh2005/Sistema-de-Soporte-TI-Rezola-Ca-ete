import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('muestra la interfaz neutral y prepara CSRF sin almacenar tokens', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ csrfToken: 'csrf-test' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <LoginPage />
        </QueryClientProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Hospital Regional de Cañete - Rezola')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Iniciar sesión' })).toBeEnabled();
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/v1/auth/csrf',
      expect.objectContaining({ credentials: 'same-origin' }),
    );
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
  });
});
