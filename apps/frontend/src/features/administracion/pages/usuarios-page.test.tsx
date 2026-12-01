import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../../../app/theme/theme';
import { usuariosApi } from '../api/usuarios-api';
import UsuariosPage from './usuarios-page';

let permissions = ['seguridad.usuarios.administrar'];

vi.mock('../../auth/hooks/use-current-session', () => ({
  useCurrentSession: () => ({
    data: {
      cuentaId: 1,
      nombreUsuario: 'admin',
      persona: { personaId: 1, nombres: 'Admin', apellidos: 'Sistema' },
      roles: [],
      permisos: permissions,
      debeCambiarPassword: false,
    },
    isPending: false,
    isError: false,
  }),
}));

const renderPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <UsuariosPage />
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
};

const role = {
  rolId: 2,
  codigo: 'tecnico',
  nombre: 'Técnico',
  estado: 'ACTIVO',
  permisosConfigurados: 1,
};

describe('UsuariosPage', () => {
  afterEach(() => {
    permissions = ['seguridad.usuarios.administrar'];
    vi.restoreAllMocks();
  });

  it('bloquea la administración cuando falta el permiso', () => {
    permissions = [];
    renderPage();
    expect(screen.getByRole('alert')).toHaveTextContent(/no tienes permiso/i);
  });

  it('muestra cuentas, permite crear una cuenta y presenta la contraseña temporal una sola vez', async () => {
    vi.spyOn(usuariosApi, 'cuentas').mockResolvedValue({
      items: [
        {
          cuentaId: 7,
          nombreUsuario: 'jperez',
          estado: 'ACTIVA',
          personaId: 10,
          nombres: 'Juan',
          apellidos: 'Pérez',
          roles: 'Técnico',
          version: 'v1',
        },
      ],
      pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
    });
    vi.spyOn(usuariosApi, 'roles').mockResolvedValue([role]);
    vi.spyOn(usuariosApi, 'personasDisponibles').mockResolvedValue({
      items: [{ personaId: 11, nombres: 'Ana', apellidos: 'López' }],
      pagination: { page: 1, pageSize: 50, totalItems: 1, totalPages: 1 },
    });
    const create = vi.spyOn(usuariosApi, 'crear').mockResolvedValue({
      cuentaId: 8,
      passwordTemporal: 'Temporal-123456',
      fechaExpiracionTemporal: '2026-11-25T12:00:00Z',
    });

    renderPage();
    expect(await screen.findByText(/Juan Pérez · jperez/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Persona activa sin cuenta' }));
    await userEvent.click(await screen.findByRole('option', { name: 'López, Ana' }));
    await userEvent.type(screen.getByLabelText('Nombre de usuario'), 'alopez');
    await userEvent.click(screen.getByLabelText('Técnico'));
    await userEvent.click(screen.getByRole('button', { name: 'Crear' }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        { personaId: 11, nombreUsuario: 'alopez', rolIds: [2] },
        expect.anything(),
      ),
    );
    expect(await screen.findByText('Temporal-123456')).toBeInTheDocument();
    expect(screen.getByText(/Muéstrala una sola vez/i)).toBeInTheDocument();
  });
});
