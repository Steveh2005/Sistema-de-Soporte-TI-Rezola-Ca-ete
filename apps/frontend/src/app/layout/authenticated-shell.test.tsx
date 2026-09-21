import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../theme/theme';
import { AuthenticatedShell } from './authenticated-shell';

const logoutMock = vi.fn().mockResolvedValue(undefined);
let effectivePermissions = ['seguridad.administrar'];
vi.mock('../../features/auth/api/auth-api', () => ({ logout: () => logoutMock() }));
vi.mock('../../features/auth/hooks/use-current-session', () => ({
  useCurrentSession: () => ({
    data: {
      cuentaId: 1,
      nombreUsuario: 'cuenta',
      persona: { personaId: 1, nombres: 'Persona', apellidos: 'Prueba' },
      roles: [{ codigo: 'administrador', nombre: 'Administrador' }],
      permisos: effectivePermissions,
      debeCambiarPassword: false,
    },
  }),
}));

describe('AuthenticatedShell', () => {
  beforeEach(() => {
    logoutMock.mockClear();
    effectivePermissions = ['seguridad.administrar'];
  });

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

  it('habilita Organización exclusivamente con el permiso efectivo de consulta', () => {
    effectivePermissions = ['organizacion.consultar'];
    const queryClient = new QueryClient();
    render(
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/panel']}>
            <Routes>
              <Route element={<AuthenticatedShell />}>
                <Route path="/panel" element={<div>Panel</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    );
    expect(screen.getByText('Organización')).toBeInTheDocument();
    expect(screen.getByText('Unidades organizacionales')).toBeInTheDocument();
  });

  it('muestra el contexto de Organización y refuerza el submenú activo', async () => {
    effectivePermissions = ['organizacion.consultar'];
    const queryClient = new QueryClient();
    render(
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/datos-maestros/organizacion/unidades']}>
            <Routes>
              <Route element={<AuthenticatedShell />}>
                <Route
                  path="/datos-maestros/organizacion/unidades"
                  element={<div>Unidades de prueba</div>}
                />
              </Route>
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    );

    expect(screen.getByText('Datos Maestros · Organización')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    expect(screen.getByRole('button', { name: 'Unidades organizacionales' })).toHaveClass(
      'Mui-selected',
    );
  });
});

describe('AuthenticatedShell layout', () => {
  it('does not add a second sidebar offset to desktop content', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('min-width'),
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }));
    const queryClient = new QueryClient();
    render(
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/panel']}>
            <Routes>
              <Route element={<AuthenticatedShell />}>
                <Route path="/panel" element={<div>Panel</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    );

    expect(screen.getByTestId('authenticated-shell-content')).not.toHaveAttribute(
      'style',
      expect.stringContaining('margin-left'),
    );
  });

  it('does not reserve sidebar width while the mobile drawer is closed', () => {
    const queryClient = new QueryClient();
    render(
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/panel']}>
            <Routes>
              <Route element={<AuthenticatedShell />}>
                <Route path="/panel" element={<div>Panel</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    );

    expect(screen.getByTestId('authenticated-shell-content')).not.toHaveAttribute(
      'style',
      expect.stringContaining('margin-left'),
    );
  });
});
