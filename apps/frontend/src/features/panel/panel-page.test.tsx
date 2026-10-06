import { ThemeProvider } from '@mui/material';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { theme } from '../../app/theme/theme';
import { PanelPage } from './panel-page';

vi.mock('../auth/hooks/use-current-session', () => ({
  useCurrentSession: () => ({
    data: {
      cuentaId: 1,
      nombreUsuario: 'stevefx15',
      persona: { personaId: 1, nombres: '  stive   alonso ', apellidos: 'AYLLON HUARI' },
      roles: [{ codigo: 'administrador', nombre: 'Administrador' }],
      permisos: ['inventario.bienes.consultar', 'seguridad.administrar'],
      debeCambiarPassword: false,
    },
  }),
}));

function renderPanel(): void {
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/panel']}>
        <Routes>
          <Route path="/panel" element={<PanelPage />} />
          <Route path="/inventario/bienes" element={<div>Inventario destino</div>} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('PanelPage', () => {
  it('presenta datos reales normalizados sin exponer permisos técnicos en la tarjeta', () => {
    renderPanel();
    expect(screen.getByRole('heading', { name: 'Stive Alonso' })).toBeInTheDocument();
    expect(screen.getByText('Stive Alonso Ayllon Huari')).toBeInTheDocument();
    expect(screen.getByText('Cuenta: stevefx15')).toBeInTheDocument();
    expect(screen.getByText('Rol: Administrador')).toBeInTheDocument();
    expect(screen.queryByText('inventario.bienes.consultar')).not.toBeInTheDocument();
  });

  it('muestra permisos reales bajo demanda', async () => {
    renderPanel();
    await userEvent.click(screen.getByRole('button', { name: 'Ver 2 permisos' }));
    expect(screen.getByRole('dialog', { name: 'Permisos de la sesión' })).toBeInTheDocument();
    expect(screen.getByText('inventario.bienes.consultar')).toBeInTheDocument();
    expect(screen.getByText('seguridad.administrar')).toBeInTheDocument();
  });

  it('navega únicamente desde un módulo disponible', async () => {
    renderPanel();
    const available = screen.getByRole('button', { name: 'Ir al módulo' });
    await userEvent.click(available);
    expect(await screen.findByText('Inventario destino')).toBeInTheDocument();
  });
});
