import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../../../app/theme/theme';
import { LoginPage } from './login-page';

function renderPage(): void {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <LoginPage />
        </QueryClientProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('LoginPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('presenta identidad institucional, hero y formulario accesible', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ csrfToken: 'csrf-test' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    renderPage();
    expect(screen.getByRole('heading', { name: 'Bienvenido' })).toBeInTheDocument();
    expect(screen.getAllByText('Hospital Regional de Cañete – Rezola')).toHaveLength(2);
    expect(screen.getByTestId('login-hero')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Gobierno Regional de Lima – Hospital Rezola Cañete' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Usuario')).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('autocomplete', 'current-password');
    expect(await screen.findByRole('button', { name: 'Iniciar sesión' })).toBeEnabled();
    expect(screen.queryByText('Recordarme')).not.toBeInTheDocument();
    expect(screen.queryByText('¿Olvidaste tu contraseña?')).not.toBeInTheDocument();
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
  });

  it('alterna visibilidad de contraseña y conserva el valor', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ csrfToken: 'csrf-test' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    renderPage();
    const password = screen.getByLabelText('Contraseña');
    await userEvent.type(password, 'password-seguro');
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(password).toHaveAttribute('type', 'text');
    expect(password).toHaveValue('password-seguro');
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('muestra validación y un mensaje genérico cuando el inicio de sesión responde 401', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ csrfToken: 'csrf-test' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Credenciales inválidas.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    renderPage();
    await screen.findByRole('button', { name: 'Iniciar sesión' });
    await userEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(await screen.findByText('Ingrese el usuario.')).toBeInTheDocument();
    expect(screen.getByText(/al menos 12 caracteres/i)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Usuario'), 'usuario');
    await userEvent.type(screen.getByLabelText('Contraseña'), 'password-seguro');
    await userEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Usuario o contraseña incorrectos.'),
    );
  });

  it('permite reintentar la preparación CSRF sin recargar la página', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    fetchMock.mockRejectedValueOnce(new Error('sin conexión'));
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ csrfToken: 'csrf-recuperado' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    renderPage();
    expect(
      await screen.findByText('No fue posible preparar el inicio de sesión.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Usuario'), 'usuario');
    await userEvent.type(screen.getByLabelText('Contraseña'), 'password-seguro');
    await userEvent.type(screen.getByLabelText('Contraseña'), '{enter}');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('button', { name: 'Iniciar sesión' })).toBeEnabled();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
