import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../../../app/theme/theme';
import { ApiError } from '../../../shared/api/http-client';
import { organizacionApi } from '../api/organizacion-api';
import { RemoteOrganizationSelector } from './remote-organization-selector';

const page = (items: unknown[] = []) => ({
  items,
  pagination: { page: 1, pageSize: 25, totalItems: items.length, totalPages: 1 },
});

function renderSelector(kind: 'unidad' | 'ubicacion' | 'funcion' = 'unidad') {
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}
      >
        <RemoteOrganizationSelector
          kind={kind}
          label="Unidad padre"
          value={null}
          allowRoot
          onChange={vi.fn()}
        />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe('RemoteOrganizationSelector', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('treats an empty list as valid and keeps the root option', async () => {
    const units = vi.spyOn(organizacionApi, 'unidades').mockResolvedValue(page() as never);
    renderSelector();

    await waitFor(() => expect(units).toHaveBeenCalledWith(1, 25, undefined, expect.anything()));
    await userEvent.click(screen.getByRole('combobox', { name: 'Unidad padre' }));

    expect(await screen.findByRole('option', { name: 'Sin padre / raíz' })).toBeInTheDocument();
    expect(screen.queryByText('Error al buscar opciones.')).not.toBeInTheDocument();
  });

  it('never uses the synthetic root option as remote search text', async () => {
    const units = vi.spyOn(organizacionApi, 'unidades').mockResolvedValue(page() as never);
    const user = userEvent.setup();
    renderSelector();

    await waitFor(() => expect(units).toHaveBeenCalledWith(1, 25, undefined, expect.anything()));
    await user.click(screen.getByRole('combobox', { name: 'Unidad padre' }));
    await user.click(await screen.findByRole('option', { name: 'Sin padre / raíz' }));
    await new Promise((resolve) => window.setTimeout(resolve, 300));

    expect(units).not.toHaveBeenCalledWith(1, 25, 'Sin padre / raíz', expect.anything());
  });

  it('uses actual typed text as the remote search criterion', async () => {
    const units = vi.spyOn(organizacionApi, 'unidades').mockResolvedValue(page() as never);
    const user = userEvent.setup();
    renderSelector();

    await user.type(screen.getByRole('combobox', { name: 'Unidad padre' }), 'adm');
    await waitFor(() => expect(units).toHaveBeenCalledWith(1, 25, 'adm', expect.anything()));
  });

  it('shows a lookup error only when the request actually fails', async () => {
    vi.spyOn(organizacionApi, 'unidades').mockRejectedValue(new ApiError(500, 'Network failure'));
    renderSelector();

    expect(await screen.findByText('Error al buscar opciones.')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Unidad padre' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('shows active resources by name and never exposes editable IDs', async () => {
    vi.spyOn(organizacionApi, 'unidades').mockResolvedValue(
      page([
        {
          unidadId: 7,
          unidadPadreId: null,
          nombreOficial: 'Unidad de Soporte',
          estado: 'ACTIVA',
        },
        {
          unidadId: 8,
          unidadPadreId: null,
          nombreOficial: 'Unidad inactiva',
          estado: 'INACTIVA',
        },
      ]) as never,
    );
    renderSelector();

    await userEvent.click(await screen.findByRole('combobox', { name: 'Unidad padre' }));
    expect(await screen.findByRole('option', { name: 'Unidad de Soporte' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Unidad inactiva/i })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Unidad padre' })).toHaveAttribute('type', 'text');
  });

  it.each([
    ['unidad', 'unidades'],
    ['ubicacion', 'ubicaciones'],
    ['funcion', 'funciones'],
  ] as const)('uses a contract-valid pageSize for %s', async (kind, method) => {
    const lookup = vi.spyOn(organizacionApi, method).mockResolvedValue(page() as never);
    renderSelector(kind);
    await waitFor(() => expect(lookup).toHaveBeenCalledWith(1, 25, undefined, expect.anything()));
  });
});
