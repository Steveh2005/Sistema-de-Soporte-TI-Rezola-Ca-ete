import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ActasEntregaPage from './actas-entrega-page';

const session = vi.hoisted(() => ({ permisos: [] as string[], roles: [] as Array<{ codigo: string; nombre: string }> }));

vi.mock('../../auth/hooks/use-current-session', () => ({
  useCurrentSession: () => ({ data: session }),
}));
vi.mock('../api/actas-entrega-api', () => ({
  actasEntregaApi: {
    listar: vi.fn().mockResolvedValue([]),
    crear: vi.fn(),
    pendientesEntrega: vi.fn().mockResolvedValue([]),
    pendientesRecepcion: vi.fn().mockResolvedValue([]),
    entregadoresDisponibles: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock('../../organizacion/components/remote-organization-selector', () => ({
  RemoteOrganizationSelector: ({ label }: { label: string }) => <input aria-label={label} />,
}));

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ActasEntregaPage />
    </QueryClientProvider>,
  );
}

describe('M13 Actas de Entrega', () => {
  beforeEach(() => {
    session.permisos = [];
    session.roles = [];
  });

  it('no expone el borrador a una sesión sin permiso de consulta', () => {
    renderPage();
    expect(
      screen.getByText('No tienes permiso para consultar ni firmar Actas de Entrega.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Formalizar')).not.toBeInTheDocument();
  });

  it('elige destino por nombre, no por identificadores técnicos', async () => {
    session.permisos = [
      'actas.entrega.consultar',
      'actas.entrega.crear',
      'actas.entrega.firmar.entregador',
    ];
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Nueva acta' }));

    expect(screen.getByLabelText('Unidad destino')).toBeInTheDocument();
    expect(screen.getByLabelText('Ubicación destino')).toBeInTheDocument();
    expect(screen.queryByLabelText('ID de unidad destino')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('ID de ubicación destino')).not.toBeInTheDocument();
  });

  it('permite al administrador crear el borrador seleccionando al especialista de turno', async () => {
    session.permisos = ['actas.entrega.consultar', 'actas.entrega.crear'];
    session.roles = [{ codigo: 'administrador', nombre: 'Administrador' }];
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Nueva acta' }));

    expect(screen.getByText('Especialista entregador')).toBeInTheDocument();
  });
});
