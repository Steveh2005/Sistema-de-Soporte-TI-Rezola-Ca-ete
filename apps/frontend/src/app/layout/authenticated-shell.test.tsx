import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../theme/theme';
import { AuthenticatedShell } from './authenticated-shell';

const logoutMock = vi.fn().mockResolvedValue(undefined);
vi.mock('../../features/auth/api/auth-api', () => ({ logout: () => logoutMock() }));
vi.mock('../../features/auth/hooks/use-current-session', () => ({
  useCurrentSession: () => ({
    data: {
      cuentaId: 1,
      nombreUsuario: 'cuenta',
      persona: { personaId: 1, nombres: 'Persona', apellidos: 'Prueba' },
      roles: [{ codigo: 'administrador', nombre: 'Administrador' }],
      permisos: ['seguridad.administrar'],
      debeCambiarPassword: false,
    },
  }),
}));

describe('AuthenticatedShell', () => {
  beforeEach(() => logoutMock.mockClear());

  it('muestra sidebar, identidad actual, navegación base y ejecuta logout', async () => {
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    render(
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/panel']}>
            <Routes>
              <Route element={<AuthenticatedShell />}>
                <Route path="/panel" element={<div>Contenido protegido</div>} />
              </Route>
              <Route path="/login" element={<div>Login destino</div>} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    );
    expect(screen.getByText('Soporte e Inventario TI')).toBeInTheDocument();
    expect(screen.getAllByText('Panel General')).not.toHaveLength(0);
    expect(screen.getByText('Incidencias')).toBeInTheDocument();
    expect(screen.getByText('Inventario')).toBeInTheDocument();
    expect(screen.getByText('Persona Prueba')).toBeInTheDocument();
    expect(screen.getByText('Contenido protegido')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(logoutMock).toHaveBeenCalledOnce();
    expect(await screen.findByText('Login destino')).toBeInTheDocument();
  });
});
