import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FichasBajaPanel } from './fichas-baja-panel';
import { fichasBajaApi } from '../api/fichas-baja-api';

vi.mock('../../auth/hooks/use-current-session', () => ({
  useCurrentSession: () => ({
    data: {
      permisos: ['soporte.fichas.baja.consultar', 'soporte.fichas.baja.generar.pdf'],
    },
  }),
}));
vi.mock('../api/fichas-baja-api', () => ({
  fichasBajaApi: {
    listar: vi
      .fn()
      .mockResolvedValue([{ fichaBajaId: 7, identificacionManual: 'Equipo de prueba' }]),
    pdf: vi.fn().mockResolvedValue({ versionId: 19, numeroVersion: 1 }),
  },
}));

describe('FichasBajaPanel', () => {
  it('genera y abre la versión PDF creada', async () => {
    const preview = { location: { assign: vi.fn() } } as unknown as Window;
    const opened = vi.spyOn(window, 'open').mockReturnValue(preview);
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <FichasBajaPanel fichaPedidoId={4} estado="EN_PROCESO" />
      </QueryClientProvider>,
    );
    await screen.findByText('FB 7 · Equipo de prueba');
    fireEvent.click(screen.getByRole('button', { name: 'PDF provisional' }));
    await waitFor(() => expect(fichasBajaApi.pdf).toHaveBeenCalledWith(7));
    expect(opened).toHaveBeenCalledWith('', '_blank');
    expect(preview.location.assign).toHaveBeenCalledWith(
      '/api/v1/fichas-baja/7/versiones/19/archivo',
    );
  });
});
