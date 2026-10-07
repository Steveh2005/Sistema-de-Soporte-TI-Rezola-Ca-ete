import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../../../app/theme/theme';
import { soporteApi } from '../api/soporte-api';
import { useSupportPermissions } from '../hooks/use-support-permissions';
import RequestsPage from './requests-page';

vi.mock('../api/soporte-api', () => ({
  soporteApi: {
    solicitudes: vi.fn(),
    crearSolicitud: vi.fn(),
    clasificaciones: vi.fn(),
  },
}));
vi.mock('../../organizacion/api/organizacion-api', () => ({
  organizacionApi: { unidades: vi.fn().mockResolvedValue({ items: [] }) },
}));
vi.mock('../hooks/use-support-permissions', () => ({ useSupportPermissions: vi.fn() }));

const apiMock = vi.mocked(soporteApi);
const permissionsMock = vi.mocked(useSupportPermissions);
const permissions = (overrides = {}) => ({
  solicitudesConsultar: true,
  solicitudesCrear: true,
  solicitudesActualizar: true,
  incidenciasConsultar: true,
  incidenciasCrear: true,
  crearSolicitud: true,
  ...overrides,
});
const request = {
  solicitudId: 7,
  referenciasExternas: null,
  fechaRecepcion: '2026-10-07T14:00:00Z',
  asunto: 'Falla de conectividad',
  descripcion: 'Sin acceso a la red institucional',
  personaSolicitanteId: null,
  remitenteSnapshot: 'Mesa de partes',
  observaciones: null,
  cantidadIncidencias: 1,
  unidadSolicitante: { unidadId: 4, nombre: 'Estadística' },
  version: 'opaque-v1',
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/soporte/solicitudes']}>
          <Routes>
            <Route path="/soporte/solicitudes" element={<RequestsPage />} />
            <Route path="/soporte/solicitudes/:solicitudId" element={<div>Detalle destino</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe('RequestsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permissionsMock.mockReturnValue(permissions());
    apiMock.solicitudes.mockResolvedValue({
      items: [request],
      pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
    });
  });

  it('lista Solicitudes paginadas y navega al detalle', async () => {
    renderPage();
    expect(await screen.findByText('Falla de conectividad')).toBeInTheDocument();
    expect(apiMock.solicitudes).toHaveBeenCalledWith(1, 25, {}, expect.any(AbortSignal));
    await userEvent.click(screen.getByText('Falla de conectividad'));
    expect(await screen.findByText('Detalle destino')).toBeInTheDocument();
  });

  it('muestra creación solo cuando la combinación de permisos la autoriza', async () => {
    permissionsMock.mockReturnValue(permissions({ crearSolicitud: false }));
    renderPage();
    await screen.findByText('Falla de conectividad');
    expect(screen.queryByRole('button', { name: 'Nueva Solicitud' })).not.toBeInTheDocument();
  });

  it('bloquea listado y consulta sin permiso', () => {
    permissionsMock.mockReturnValue(permissions({ solicitudesConsultar: false }));
    renderPage();
    expect(screen.getByText('No tienes acceso a esta sección.')).toBeInTheDocument();
    expect(apiMock.solicitudes).not.toHaveBeenCalled();
  });
});
