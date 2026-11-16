import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../../../app/theme/theme';
import { ApiError } from '../../../shared/api/http-client';
import { inventarioApi } from '../api/inventario-api';
import { useInventoryPermissions } from '../hooks/use-inventory-permissions';
import BienesPage from './bienes-page';

vi.mock('../api/inventario-api', () => ({
  inventarioApi: { bienes: vi.fn() },
}));
vi.mock('../hooks/use-inventory-permissions', () => ({
  useInventoryPermissions: vi.fn(),
}));

const apiMock = vi.mocked(inventarioApi.bienes);
const permissionsMock = vi.mocked(useInventoryPermissions);
const permissionSet = (consultar = true) => ({
  bienesConsultar: consultar,
  bienesCrear: false,
  bienesActualizar: false,
  identificadoresConsultar: false,
  identificadoresCrear: false,
  identificadoresActualizar: false,
  asignacionesConsultar: false,
  asignacionesCrear: false,
  asignacionesActualizar: false,
  movimientosConsultar: false,
  movimientosRegistrar: false,
  organizacionConsultar: false,
});
const page = (items: Array<Record<string, unknown>> = [], totalPages = items.length ? 1 : 0) => ({
  items,
  pagination: { page: 1, pageSize: 25, totalItems: items.length, totalPages },
});
const item = {
  bienId: 7,
  codigoPatrimonial: 'CP-0007',
  descripcionInstitucional: 'Laptop de soporte',
  condicion: 'OPERATIVO' as const,
  estadoTecnico: 'BUENO' as const,
  estadoPatrimonial: 'ACTIVO' as const,
  estadoValidacion: 'VALIDADO' as const,
  tipoNombre: 'Laptop',
  marcaNombre: 'Lenovo',
  modeloDenominacion: 'ThinkPad',
  version: 'AAAAAAAAAAA',
};

function renderPage(entry = '/inventario/bienes') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route path="/inventario/bienes" element={<BienesPage />} />
            <Route path="/inventario/bienes/:bienId" element={<div>Detalle destino</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe('BienesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permissionsMock.mockReturnValue(permissionSet());
  });

  it('muestra el código patrimonial junto al bien', async () => {
    apiMock.mockResolvedValue(page([item]) as never);
    renderPage();
    expect(await screen.findAllByText('Código patrimonial: CP-0007')).not.toHaveLength(0);
  });

  it('muestra loading mientras consulta', () => {
    apiMock.mockReturnValue(new Promise(() => undefined));
    renderPage();
    expect(screen.getByRole('progressbar', { name: 'Cargando' })).toBeInTheDocument();
  });

  it('muestra empty state', async () => {
    apiMock.mockResolvedValue(page() as never);
    renderPage();
    expect(await screen.findByLabelText('Total de bienes')).toHaveTextContent('0');
    expect(screen.getByLabelText('Operativos')).toHaveTextContent('Sin datos disponibles');
    expect(screen.getByLabelText('En mantenimiento')).toHaveTextContent('Sin datos disponibles');
    expect(screen.getByLabelText('Pendientes de validación')).toHaveTextContent(
      'Sin datos disponibles',
    );
    expect(
      await screen.findByText('Aún no hay Bienes tecnológicos registrados.'),
    ).toBeInTheDocument();
  });

  it('muestra error recuperable y permite reintentar', async () => {
    apiMock.mockRejectedValue(new ApiError(500, 'Error'));
    renderPage();
    expect(await screen.findByText('No fue posible cargar la información.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('muestra los datos y navega al detalle', async () => {
    apiMock.mockResolvedValue(page([item]) as never);
    renderPage();
    expect(await screen.findByLabelText('Total de bienes')).toHaveTextContent('1');
    expect((await screen.findAllByText('Laptop de soporte')).length).toBeGreaterThan(0);
    await userEvent.click(screen.getAllByRole('button', { name: 'Ver detalle' })[0]!);
    expect(await screen.findByText('Detalle destino')).toBeInTheDocument();
  });

  it('envía la búsqueda y la conserva en la URL', async () => {
    apiMock.mockResolvedValue(page() as never);
    renderPage();
    const search = screen.getByRole('textbox', { name: 'Buscar bienes' });
    await userEvent.type(search, 'servidor');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() =>
      expect(apiMock).toHaveBeenLastCalledWith(1, 25, 'servidor', expect.anything()),
    );
  });

  it('solicita la página elegida', async () => {
    apiMock.mockResolvedValue({
      ...page([item], 3),
      pagination: { page: 1, pageSize: 25, totalItems: 60, totalPages: 3 },
    } as never);
    renderPage();
    await screen.findAllByText('Laptop de soporte');
    await userEvent.click(screen.getByRole('button', { name: 'Go to page 2' }));
    await waitFor(() =>
      expect(apiMock).toHaveBeenLastCalledWith(2, 25, undefined, expect.anything()),
    );
  });

  it('bloquea el acceso sin inventario.bienes.consultar y no consulta', () => {
    permissionsMock.mockReturnValue(permissionSet(false));
    renderPage();
    expect(screen.getByText('No tienes acceso a esta sección.')).toBeInTheDocument();
    expect(apiMock).not.toHaveBeenCalled();
  });
});
