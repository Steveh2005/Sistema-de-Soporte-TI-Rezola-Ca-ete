import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HealthPage } from './health-page';

describe('HealthPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('muestra la comunicación satisfactoria con el backend', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'ready' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <HealthPage />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Backend disponible: ready')).toBeInTheDocument();
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/health/ready',
      expect.objectContaining({ credentials: 'same-origin' }),
    );
  });
});
