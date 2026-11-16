import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { refreshCsrf } from '../../features/auth/api/auth-api';
import { useCurrentSession } from '../../features/auth/hooks/use-current-session';
import { RequireSession } from './require-session';

vi.mock('../../features/auth/hooks/use-current-session', () => ({ useCurrentSession: vi.fn() }));
vi.mock('../../features/auth/api/auth-api', () => ({
  refreshCsrf: vi.fn().mockResolvedValue(undefined),
}));

const session = vi.mocked(useCurrentSession);
const csrf = vi.mocked(refreshCsrf);

afterEach(() => vi.clearAllMocks());

describe('RequireSession', () => {
  it('redirige a login cuando no existe sesión válida', async () => {
    session.mockReturnValue({ isPending: false, isError: true } as never);
    render(
      <MemoryRouter initialEntries={['/panel']}>
        <Routes>
          <Route element={<RequireSession />}>
            <Route path="/panel" element={<div>Privado</div>} />
          </Route>
          <Route path="/login" element={<div>Acceso requerido</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('Acceso requerido')).toBeInTheDocument();
    expect(screen.queryByText('Privado')).not.toBeInTheDocument();
    expect(csrf).not.toHaveBeenCalled();
  });

  it('conserva query y hash para volver al deep link después del login', async () => {
    session.mockReturnValue({ isPending: false, isError: true } as never);
    function LoginDestination(): React.JSX.Element {
      const location = useLocation();
      return <div>{String((location.state as { from?: string } | null)?.from)}</div>;
    }
    render(
      <MemoryRouter initialEntries={['/panel?filtro=pendiente#resumen']}>
        <Routes>
          <Route element={<RequireSession />}>
            <Route path="/panel" element={<div>Privado</div>} />
          </Route>
          <Route path="/login" element={<LoginDestination />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('/panel?filtro=pendiente#resumen')).toBeInTheDocument();
  });

  it('renueva CSRF al restaurar una sesión válida', async () => {
    session.mockReturnValue({ isPending: false, isError: false, data: { cuentaId: 1 } } as never);
    render(
      <MemoryRouter initialEntries={['/panel']}>
        <Routes>
          <Route element={<RequireSession />}>
            <Route path="/panel" element={<div>Privado</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('Privado')).toBeInTheDocument();
    await waitFor(() => expect(csrf).toHaveBeenCalledTimes(1));
  });
});
