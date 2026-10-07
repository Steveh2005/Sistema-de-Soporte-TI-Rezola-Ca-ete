import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { theme } from '../../../app/theme/theme';
import { soporteApi } from '../api/soporte-api';
import { RequestFormDialog } from './request-form-dialog';

vi.mock('../api/soporte-api', () => ({
  soporteApi: {
    clasificaciones: vi.fn().mockResolvedValue([
      {
        clasificacionIncidenciaId: 2,
        codigo: 'RED',
        nombre: 'Conectividad',
        descripcion: null,
        estado: 'ACTIVO',
        version: 'cv1',
      },
    ]),
  },
}));
vi.mock('../../organizacion/components/remote-organization-selector', () => ({
  RemoteOrganizationSelector: ({ onChange }: { onChange: (value: number) => void }) => (
    <button type="button" onClick={() => onChange(4)}>
      Seleccionar Unidad de prueba
    </button>
  ),
}));
vi.mock('./support-selectors', () => ({
  SupportPersonSelector: () => <div>Persona opcional</div>,
  SupportAssetSelector: () => <div>Bien opcional</div>,
}));

function renderDialog(onSubmit = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const trigger = document.createElement('button');
  document.body.append(trigger);
  trigger.focus();
  render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={client}>
        <RequestFormDialog open pending={false} onClose={vi.fn()} onSubmit={onSubmit} />
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return onSubmit;
}

describe('RequestFormDialog', () => {
  it('valida campos obligatorios antes de enviar', async () => {
    const onSubmit = renderDialog();
    await userEvent.click(screen.getByRole('button', { name: 'Registrar Solicitud' }));
    expect(await screen.findByText('Ingrese el asunto.')).toBeInTheDocument();
    expect(screen.getByText('Ingrese la descripción.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('envía Solicitud y primera Incidencia en un único DTO generado', async () => {
    const onSubmit = renderDialog();
    await waitFor(() => expect(soporteApi.clasificaciones).toHaveBeenCalled());
    await userEvent.type(screen.getByRole('textbox', { name: 'Asunto' }), 'Falla de red');
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Descripción' }),
      'Sin conectividad institucional',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Seleccionar Unidad de prueba' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Clasificación' }));
    await userEvent.click(screen.getByRole('option', { name: 'RED · Conectividad' }));
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Problema reportado' }),
      'El equipo no obtiene conexión',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Registrar Solicitud' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        asunto: 'Falla de red',
        unidadSolicitanteId: 4,
        personaSolicitanteId: null,
        primeraIncidencia: expect.objectContaining({
          clasificacionIncidenciaId: 2,
          bienTecnologicoId: null,
          problema: 'El equipo no obtiene conexión',
        }),
      }),
    );
    expect(soporteApi.clasificaciones).toHaveBeenCalled();
  });
});
