import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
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

  it('muestra la identidad, el rol principal y los atributos accesibles del menú', async () => {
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
    expect(screen.getByText('Soporte Técnico')).toBeInTheDocument();
    expect(screen.getAllByText('Inventario').length).toBeGreaterThan(0);
    expect(screen.getByText('Persona Prueba')).toBeInTheDocument();
    expect(screen.getByText('Administrador')).toBeInTheDocument();
    expect(screen.getByText('Contenido protegido')).toBeInTheDocument();

    const userMenuButton = screen.getByRole('button', {
      name: 'Abrir menú de usuario de Persona Prueba',
    });
    expect(userMenuButton).toHaveAttribute('aria-haspopup', 'menu');
    expect(userMenuButton).toHaveAttribute('aria-expanded', 'false');
    expect(userMenuButton).not.toHaveAttribute('aria-controls');
    expect(screen.queryByRole('menuitem', { name: 'Cerrar sesión' })).not.toBeInTheDocument();

    await userEvent.click(userMenuButton);
    expect(userMenuButton).toHaveAttribute('aria-expanded', 'true');
    expect(userMenuButton).toHaveAttribute('aria-controls', 'user-menu');
    expect(screen.getByRole('menu')).toHaveAttribute('aria-labelledby', 'user-menu-button');
    expect(screen.getByRole('menuitem', { name: 'Cerrar sesión' })).toHaveFocus();
  });

  it('cierra el menú con Escape y al pulsar fuera', async () => {
    const queryClient = new QueryClient();
    render(
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/panel']}>
            <Routes>
              <Route element={<AuthenticatedShell />}>
                <Route path="/panel" element={<div>Contenido protegido</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    );
    const user = userEvent.setup();
    const userMenuButton = screen.getByRole('button', {
      name: 'Abrir menú de usuario de Persona Prueba',
    });

    await user.click(userMenuButton);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(userMenuButton).toHaveAttribute('aria-expanded', 'false'));

    await user.click(userMenuButton);
    const backdrops = document.querySelectorAll('.MuiBackdrop-root');
    await user.click(backdrops[backdrops.length - 1] as HTMLElement);
    await waitFor(() => expect(userMenuButton).toHaveAttribute('aria-expanded', 'false'));
  });

  it('cierra sesión desde el menú, limpia la sesión en caché y redirige', async () => {
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    queryClient.setQueryData(['auth', 'current'], { cuentaId: 1 });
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

    await userEvent.click(
      screen.getByRole('button', { name: 'Abrir menú de usuario de Persona Prueba' }),
    );
    await userEvent.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }));
    expect(logoutMock).toHaveBeenCalledOnce();
    expect(await screen.findByText('Login destino')).toBeInTheDocument();
    expect(queryClient.getQueryData(['auth', 'current'])).toBeUndefined();
  });

  it('habilita Organización exclusivamente con el permiso efectivo de consulta', async () => {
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
    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    await userEvent.click(screen.getByRole('button', { name: 'Datos Maestros' }));
    expect(screen.getByText('Organización')).toBeInTheDocument();
    expect(screen.getByText('Unidades organizacionales')).toBeInTheDocument();
  });

  it('mantiene desplegado un solo módulo y permite cerrar el módulo abierto', async () => {
    effectivePermissions = ['inventario.bienes.consultar', 'organizacion.consultar'];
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

    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    const soporte = screen.getByRole('button', { name: 'Soporte Técnico' });
    const inventario = screen.getByRole('button', { name: 'Inventario' });

    await userEvent.click(soporte);
    expect(soporte).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Incidencias')).toBeInTheDocument();

    await userEvent.click(inventario);
    expect(soporte).toHaveAttribute('aria-expanded', 'false');
    expect(inventario).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByText('Incidencias')).not.toBeInTheDocument();
    expect(screen.getByText('Bienes tecnológicos')).toBeInTheDocument();

    await userEvent.click(inventario);
    expect(inventario).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Bienes tecnológicos')).not.toBeInTheDocument();
  });

  it('habilita Actas de entrega y navega con su permiso de consulta', async () => {
    effectivePermissions = ['actas.entrega.consultar'];
    const queryClient = new QueryClient();
    render(
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/panel']}>
            <Routes>
              <Route element={<AuthenticatedShell />}>
                <Route path="/panel" element={<div>Panel</div>} />
                <Route path="/documentos-y-firma/actas-entrega" element={<div>Actas</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    await userEvent.click(screen.getByRole('button', { name: 'Documentos y Firma' }));
    const actas = screen.getByRole('button', { name: 'Actas de entrega' });
    expect(actas).not.toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(actas);
    expect(await screen.findByText('Actas')).toBeInTheDocument();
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
    expect(screen.getByRole('button', { name: 'Datos Maestros' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Inventario' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByRole('button', { name: 'Unidades organizacionales' })).toHaveClass(
      'Mui-selected',
    );
  });

  it('habilita Bienes tecnológicos y navega solo con inventario.bienes.consultar', async () => {
    effectivePermissions = ['inventario.bienes.consultar'];
    const queryClient = new QueryClient();
    render(
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/panel']}>
            <Routes>
              <Route element={<AuthenticatedShell />}>
                <Route path="/panel" element={<div>Panel</div>} />
                <Route path="/inventario/bienes" element={<div>Listado de bienes</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    await userEvent.click(screen.getByRole('button', { name: 'Inventario' }));
    const bienes = screen.getByRole('button', { name: 'Bienes tecnológicos' });
    expect(bienes).toHaveAttribute('aria-disabled', 'false');
    await userEvent.click(bienes);
    expect(await screen.findByText('Listado de bienes')).toBeInTheDocument();
    expect(screen.getAllByText('Inventario').length).toBeGreaterThan(0);
  });

  it('mantiene Bienes tecnológicos deshabilitado sin permiso', async () => {
    effectivePermissions = [];
    const queryClient = new QueryClient();
    render(
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/panel']}>
            <Routes>
              <Route element={<AuthenticatedShell />}>
                <Route path="/panel" element={<div>Panel sin inventario</div>} />
                <Route path="/inventario/bienes" element={<div>Listado de bienes</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    await userEvent.click(screen.getByRole('button', { name: 'Inventario' }));
    const bienes = screen.getByRole('button', { name: 'Bienes tecnológicos' });
    expect(bienes).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(bienes);
    expect(screen.getByText('Panel sin inventario')).toBeInTheDocument();
    expect(screen.queryByText('Listado de bienes')).not.toBeInTheDocument();
  });

  it('habilita únicamente la navegación de Solicitudes con el permiso de consulta', async () => {
    effectivePermissions = ['soporte.solicitudes.consultar'];
    const queryClient = new QueryClient();
    render(
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/panel']}>
            <Routes>
              <Route element={<AuthenticatedShell />}>
                <Route path="/panel" element={<div>Panel</div>} />
                <Route path="/soporte/solicitudes" element={<div>Listado de Solicitudes</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    await userEvent.click(screen.getByRole('button', { name: 'Soporte Técnico' }));
    const requests = screen.getByRole('button', { name: 'Solicitudes' });
    expect(requests).toHaveAttribute('aria-disabled', 'false');
    expect(screen.getByRole('button', { name: 'Incidencias' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );

    await userEvent.click(requests);
    expect(await screen.findByText('Listado de Solicitudes')).toBeInTheDocument();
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
