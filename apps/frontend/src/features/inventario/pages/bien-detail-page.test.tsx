import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../../../app/theme/theme';
import { ApiError } from '../../../shared/api/http-client';
import { inventarioApi } from '../api/inventario-api';
import { useInventoryPermissions } from '../hooks/use-inventory-permissions';
import BienDetailPage from './bien-detail-page';

vi.mock('../api/inventario-api', () => ({
  inventarioApi: {
    bien: vi.fn(),
    caracteristicas: vi.fn(),
    identificadores: vi.fn(),
    asignaciones: vi.fn(),
    movimientos: vi.fn(),
  },
}));
vi.mock('../hooks/use-inventory-permissions', () => ({
  useInventoryPermissions: vi.fn(),
}));

const bienMock = vi.mocked(inventarioApi.bien);
const configurationMock = vi.mocked(inventarioApi.caracteristicas);
const identifiersMock = vi.mocked(inventarioApi.identificadores);
const assignmentsMock = vi.mocked(inventarioApi.asignaciones);
const movementsMock = vi.mocked(inventarioApi.movimientos);
const permissionsMock = vi.mocked(useInventoryPermissions);

const permissions = (
  identifiers = true,
  bienes = true,
  assignments = false,
  movements = false,
) => ({
  bienesConsultar: bienes,
  bienesCrear: false,
  bienesActualizar: false,
  identificadoresConsultar: identifiers,
  identificadoresCrear: false,
  identificadoresActualizar: false,
  asignacionesConsultar: assignments,
  asignacionesCrear: false,
  asignacionesActualizar: false,
  movimientosConsultar: movements,
  movimientosRegistrar: false,
  organizacionConsultar: false,
});

const bien = {
  bienId: 7,
  tipoId: 2,
  marcaId: 3,
  modeloId: 4,
  descripcionInstitucional: 'Laptop de soporte',
  color: 'Negro',
  fechaAdquisicion: '2026-09-20',
  condicion: 'OPERATIVO' as const,
  estadoTecnico: 'BUENO' as const,
  estadoPatrimonial: 'ACTIVO' as const,
  estadoValidacion: 'VALIDADO' as const,
  observaciones: 'Equipo institucional',
  tipoNombre: 'Laptop',
  marcaNombre: 'Lenovo',
  modeloDenominacion: 'ThinkPad',
  caracteristicas: [{ valorId: 10, caracteristicaId: 20, valor: 16, version: 'AAAAAAAAAAA' }],
  version: 'AAAAAAAAAAB',
};

const configuration = [
  {
    caracteristicaId: 20,
    codigo: 'RAM',
    nombre: 'Memoria RAM',
    tipoValor: 'ENTERO' as const,
    unidadMedidaId: 5,
    unidadMedidaCodigo: 'GB',
    unidadMedidaNombre: 'Gigabyte',
    esObligatoria: true,
    orden: 1,
    opciones: [],
  },
];

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/inventario/bienes/7']}>
          <Routes>
            <Route path="/inventario/bienes/:bienId" element={<BienDetailPage />} />
            <Route path="/inventario/bienes" element={<div>Listado destino</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe('BienDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permissionsMock.mockReturnValue(permissions());
    bienMock.mockResolvedValue(bien);
    configurationMock.mockResolvedValue(configuration);
    identifiersMock.mockResolvedValue([]);
    assignmentsMock.mockResolvedValue({ actual: null, historial: [] });
    movementsMock.mockResolvedValue({ situacionActual: null, historial: [] });
  });

  it('muestra un detalle válido sin presentar Serie como propiedad', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Laptop de soporte' })).toBeInTheDocument();
    expect(screen.getByText('Equipo institucional')).toBeInTheDocument();
    expect(screen.queryByText('Serie')).not.toBeInTheDocument();
  });

  it('muestra estado 404 para un Bien inexistente', async () => {
    bienMock.mockRejectedValue(new ApiError(404, 'No existe'));
    renderPage();
    expect(
      await screen.findByText('El Bien tecnológico solicitado no existe.'),
    ).toBeInTheDocument();
  });

  it('bloquea el deep link sin inventario.bienes.consultar y no consulta', () => {
    permissionsMock.mockReturnValue(permissions(false, false));
    renderPage();
    expect(screen.getByText('No tienes acceso a esta sección.')).toBeInTheDocument();
    expect(bienMock).not.toHaveBeenCalled();
    expect(configurationMock).not.toHaveBeenCalled();
    expect(identifiersMock).not.toHaveBeenCalled();
  });

  it('presenta los tabs de lectura requeridos', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Laptop de soporte' });
    expect(screen.getByRole('tab', { name: 'Resumen' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Características' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Identificadores' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Asignación' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Movimientos' })).toBeInTheDocument();
  });

  it('muestra características existentes con nombre y unidad en modo read-only', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Laptop de soporte' });
    await userEvent.click(screen.getByRole('tab', { name: 'Características' }));
    expect(await screen.findByText('Memoria RAM')).toBeInTheDocument();
    expect(screen.getByText('ENTERO · Gigabyte')).toBeInTheDocument();
    expect(screen.getByText('16')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('muestra identificadores vigentes e históricos con permiso', async () => {
    identifiersMock.mockResolvedValue([
      {
        identificadorId: 1,
        tipoIdentificadorBienId: 1,
        tipoCodigo: 'SERIE',
        tipoNombre: 'Serie',
        alcanceUnicidad: 'GLOBAL',
        valor: 'ABC-123',
        vigenteDesde: '2026-09-20T15:00:00.000Z',
        vigenteHasta: null,
        tipoEstado: 'ACTIVO',
        version: 'AAAAAAAAAAA',
      },
      {
        identificadorId: 2,
        tipoIdentificadorBienId: 2,
        tipoCodigo: 'PATRIMONIO',
        tipoNombre: 'Código patrimonial',
        alcanceUnicidad: 'NINGUNA',
        valor: 'OLD-01',
        vigenteDesde: '2025-01-01T15:00:00.000Z',
        vigenteHasta: '2026-01-01T15:00:00.000Z' as never,
        tipoEstado: 'INACTIVO',
        version: 'AAAAAAAAAAB',
      },
    ]);
    renderPage();
    await screen.findByRole('heading', { name: 'Laptop de soporte' });
    await userEvent.click(screen.getByRole('tab', { name: 'Identificadores' }));
    expect(await screen.findByText('ABC-123')).toBeInTheDocument();
    expect(screen.getByText('OLD-01')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Vigentes' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Historial' })).toBeInTheDocument();
  });

  it('mantiene la fecha civil y presenta instantes en es-PE para America/Lima', async () => {
    const realDateTimeFormat = Intl.DateTimeFormat;
    const dateTimeFormatSpy = vi
      .spyOn(Intl, 'DateTimeFormat')
      .mockImplementation(function dateTimeFormat(locales, options) {
        return new realDateTimeFormat(locales, { ...options, timeZone: 'America/Lima' });
      });
    identifiersMock.mockResolvedValue([
      {
        identificadorId: 1,
        tipoIdentificadorBienId: 1,
        tipoCodigo: 'SERIE',
        tipoNombre: 'Serie',
        alcanceUnicidad: 'GLOBAL',
        valor: 'ABC-123',
        vigenteDesde: '2026-09-20T15:00:00.000Z',
        vigenteHasta: null,
        tipoEstado: 'ACTIVO',
        version: 'AAAAAAAAAAA',
      },
    ]);

    try {
      renderPage();
      expect(await screen.findByText('20 set. 2026')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('tab', { name: 'Identificadores' }));
      expect(await screen.findByText('Desde: 20 set. 2026, 10:00 a. m.')).toBeInTheDocument();
      expect(dateTimeFormatSpy).toHaveBeenCalledWith('es-PE', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'America/Lima',
      });
    } finally {
      dateTimeFormatSpy.mockRestore();
    }
  });

  it('no consulta identificadores sin permiso', async () => {
    permissionsMock.mockReturnValue(permissions(false));
    renderPage();
    await screen.findByRole('heading', { name: 'Laptop de soporte' });
    await userEvent.click(screen.getByRole('tab', { name: 'Identificadores' }));
    expect(
      screen.getByText('No tienes acceso a los identificadores de este Bien.'),
    ).toBeInTheDocument();
    expect(identifiersMock).not.toHaveBeenCalled();
  });

  it('consulta asignaciones y movimientos desde el detalle sin usar endpoints globales', async () => {
    permissionsMock.mockReturnValue(permissions(true, true, true, true));
    renderPage();
    await screen.findByRole('heading', { name: 'Laptop de soporte' });
    await userEvent.click(screen.getByRole('tab', { name: 'Asignación' }));
    expect(
      await screen.findByText('El Bien no tiene una asignación formal vigente.'),
    ).toBeInTheDocument();
    expect(assignmentsMock).toHaveBeenCalledWith(7, expect.anything());

    await userEvent.click(screen.getByRole('tab', { name: 'Movimientos' }));
    expect(
      await screen.findByText('La historia física aún no fue inicializada.'),
    ).toBeInTheDocument();
    expect(movementsMock).toHaveBeenCalledWith(7, expect.anything());
  });
});
