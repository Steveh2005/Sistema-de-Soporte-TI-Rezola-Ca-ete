import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../../../app/theme/theme';
import { httpGet } from '../../../shared/api/http-client';
import { useCurrentSession } from '../../auth/hooks/use-current-session';
import RedIpPage from './red-ip-page';

vi.mock('../../../shared/api/http-client', async () => {
  const actual = await vi.importActual<typeof import('../../../shared/api/http-client')>(
    '../../../shared/api/http-client',
  );
  return { ...actual, httpGet: vi.fn() };
});
vi.mock('../../auth/hooks/use-current-session', () => ({ useCurrentSession: vi.fn() }));

const get = vi.mocked(httpGet);
const session = vi.mocked(useCurrentSession);
const renderPage = () =>
  render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <RedIpPage />
      </QueryClientProvider>
    </ThemeProvider>,
  );

describe('RedIpPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.mockReturnValue({ data: { permisos: ['red.interfaces.consultar'] } } as never);
  });

  it('muestra solo los cinco campos del inventario simple', async () => {
    get.mockResolvedValue([
      {
        ip: '10.20.30.15',
        mac: 'AA:BB:CC:DD:EE:FF',
        dependencia: 'UEI',
        ambiente: 'Sala 1',
        usuario: 'Pérez, Ana',
      },
    ] as never);
    renderPage();
    expect(await screen.findByText('10.20.30.15')).toBeInTheDocument();
    for (const name of ['IP', 'MAC', 'Dependencia', 'Ambiente', 'Usuario'])
      expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/api/v1/red/inventario-simple', expect.anything());
  });
});
