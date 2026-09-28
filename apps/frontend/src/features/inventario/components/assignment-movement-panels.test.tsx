import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../../../app/theme/theme';
import { inventarioApi } from '../api/inventario-api';
import { AssignmentsPanel } from './assignment-movement-panels';

vi.mock('../api/inventario-api', () => ({
  inventarioApi: {
    asignaciones: vi.fn(),
    crearAsignacion: vi.fn(),
    cerrarAsignacion: vi.fn(),
    reasignarAsignacion: vi.fn(),
  },
}));

vi.mock('./inventory-command-dialog', () => ({
  InventoryCommandDialog: ({
    onSubmit,
  }: {
    onSubmit: (values: Record<string, unknown>) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onSubmit({
          modalidad: 'UNIDAD_ORGANIZACIONAL',
          unidadId: 8,
          ubicacionId: null,
          personaId: null,
          fecha: '2026-09-28T10:30',
          observaciones: '',
        })
      }
    >
      Confirmar diálogo
    </button>
  ),
}));

const current = {
  asignacionId: 11,
  modalidad: 'UNIDAD_ORGANIZACIONAL' as const,
  unidadOrganizacionalId: 8,
  unidadNombre: 'Unidad vigente',
  personaId: null,
  personaNombre: null,
  vigenteDesde: '2026-09-20T15:00:00Z',
  vigenteHasta: null,
  observaciones: null,
  version: 'AAAAAAAAAAA',
};

function renderPanel(canCreate = false): void {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <AssignmentsPanel
          bienId={7}
          canCreate={canCreate}
          canUpdate={false}
          canSelectOrganization
        />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe('AssignmentsPanel', () => {
  beforeEach(() => vi.clearAllMocks());

  it('no repite la asignación vigente dentro del historial cerrado', async () => {
    vi.mocked(inventarioApi.asignaciones).mockResolvedValue({
      actual: current,
      historial: [current],
    });

    renderPanel();

    expect(await screen.findByText('Unidad vigente')).toBeInTheDocument();
    expect(screen.getAllByText('Unidad vigente')).toHaveLength(1);
    expect(screen.queryByText('Cerrada')).not.toBeInTheDocument();
    expect(screen.getByText('No hay asignaciones históricas.')).toBeInTheDocument();
  });

  it('envía la fecha efectiva interpretada en America/Lima', async () => {
    vi.mocked(inventarioApi.asignaciones).mockResolvedValue({ actual: null, historial: [] });
    vi.mocked(inventarioApi.crearAsignacion).mockResolvedValue({} as never);

    renderPanel(true);
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar asignación' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar diálogo' }));

    await waitFor(() =>
      expect(inventarioApi.crearAsignacion).toHaveBeenCalledWith(7, {
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: 8,
        personaId: null,
        vigenteDesde: '2026-09-28T10:30:00-05:00',
        observaciones: null,
      }),
    );
  });
});
