import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../../../app/theme/theme';
import { ApiError } from '../../../shared/api/http-client';
import type { ActualizarUnidadSolicitudInput, CrearIncidenciaInput } from '../types/soporte';
import { soporteApi } from '../api/soporte-api';
import { useSupportPermissions } from '../hooks/use-support-permissions';
import RequestDetailPage from './request-detail-page';

vi.mock('../api/soporte-api', () => ({
  soporteApi: {
    solicitud: vi.fn(),
    actualizarUnidad: vi.fn(),
    agregarIncidencia: vi.fn(),
  },
}));
vi.mock('../hooks/use-support-permissions', () => ({ useSupportPermissions: vi.fn() }));
vi.mock('../components/update-unit-dialog', () => ({
  UpdateUnitDialog: ({
    open,
    version,
    onSubmit,
  }: {
    open: boolean;
    version: string;
    onSubmit: (input: ActualizarUnidadSolicitudInput) => void;
  }) =>
    open ? (
      <button onClick={() => onSubmit({ version, unidadSolicitanteId: 9 })}>
        Confirmar Unidad de prueba
      </button>
    ) : null,
}));
vi.mock('../components/incidence-form-dialog', () => ({
  IncidenceFormDialog: ({
    open,
    onSubmit,
  }: {
    open: boolean;
    onSubmit: (input: CrearIncidenciaInput) => void;
  }) =>
    open ? (
      <button
        onClick={() =>
          onSubmit({
            clasificacionIncidenciaId: 2,
            bienTecnologicoId: null,
            referenciaOriginalBien: null,
            problema: 'Nueva falla',
            impacto: 'BAJO',
            severidad: 'BAJA',
            observaciones: null,
          })
        }
      >
        Confirmar Incidencia de prueba
      </button>
    ) : null,
}));

const apiMock = vi.mocked(soporteApi);
const permissionsMock = vi.mocked(useSupportPermissions);
const detail = {
  solicitudId: 7,
  referenciasExternas: null,
  fechaRecepcion: '2026-10-07T14:00:00Z',
  asunto: 'Falla de conectividad',
  descripcion: 'Sin acceso a la red institucional',
  personaSolicitanteId: null,
  remitenteSnapshot: null,
  observaciones: null,
  cantidadIncidencias: 1,
  unidadSolicitante: { unidadId: 4, nombre: 'Estadística' },
  version: 'opaque-v1',
  incidencias: [
    {
      incidenciaId: 11,
      codigo: 'INC-11',
      solicitudId: 7,
      bienTecnologicoId: null,
      referenciaOriginalBien: null,
      problema: 'Sin acceso',
      impacto: 'MEDIO' as const,
      severidad: 'ALTA' as const,
      observaciones: null,
      clasificacion: { clasificacionIncidenciaId: 2, codigo: 'RED', nombre: 'Red' },
      unidadSolicitante: { unidadId: 4, nombre: 'Estadística' },
      estadoActual: 'REGISTRADA' as const,
      secuenciaEstadoActual: 1,
      prioridadActual: 'ALTA' as const,
      secuenciaPrioridadActual: 1,
      tipoDeterminacionPrioridadActual: 'CALCULADA' as const,
      version: 'incident-v1',
    },
  ],
};

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/soporte/solicitudes/7']}>
          <Routes>
            <Route path="/soporte/solicitudes/:solicitudId" element={<RequestDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe('RequestDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permissionsMock.mockReturnValue({
      solicitudesConsultar: true,
      solicitudesCrear: true,
      solicitudesActualizar: true,
      incidenciasConsultar: true,
      incidenciasCrear: true,
      crearSolicitud: true,
    });
    apiMock.solicitud.mockResolvedValue(detail);
    apiMock.actualizarUnidad.mockResolvedValue({ solicitudId: 7, version: 'opaque-v2' });
    apiMock.agregarIncidencia.mockResolvedValue({ incidenciaId: 12, version: 'incident-v1' });
  });

  it('muestra el detalle y agrega una Incidencia mediante el endpoint existente', async () => {
    renderPage();
    expect(await screen.findByText('INC-11 · Red')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Agregar Incidencia' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar Incidencia de prueba' }));
    expect(apiMock.agregarIncidencia).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ problema: 'Nueva falla', bienTecnologicoId: null }),
    );
  });

  it('envía el ROWVERSION opaco al actualizar Unidad', async () => {
    renderPage();
    await screen.findByText('Falla de conectividad');
    await userEvent.click(screen.getByRole('button', { name: 'Actualizar Unidad' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar Unidad de prueba' }));
    expect(apiMock.actualizarUnidad).toHaveBeenCalledWith(7, {
      version: 'opaque-v1',
      unidadSolicitanteId: 9,
    });
  });

  it('refresca e informa al usuario ante conflicto 409', async () => {
    apiMock.actualizarUnidad.mockRejectedValueOnce(
      new ApiError(409, 'Conflicto', 'CONCURRENCIA_REGISTRO_MODIFICADO'),
    );
    renderPage();
    await screen.findByText('Falla de conectividad');
    await userEvent.click(screen.getByRole('button', { name: 'Actualizar Unidad' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar Unidad de prueba' }));

    expect(
      await screen.findByText(/La Solicitud fue modificada por otro usuario/i),
    ).toBeInTheDocument();
    await waitFor(() => expect(apiMock.solicitud.mock.calls.length).toBeGreaterThan(1));
  });
});
