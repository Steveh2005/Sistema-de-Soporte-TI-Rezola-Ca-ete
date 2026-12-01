import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { ApiError } from '../../../shared/api/http-client';
import { FichasSoportePanel } from './fichas-soporte-panel';
import { fichasSoporteApi } from '../api/fichas-soporte-api';

vi.mock('../../auth/hooks/use-current-session', () => ({
  useCurrentSession: () => ({
    data: {
      permisos: [
        'soporte.fichas.soporte.consultar',
        'soporte.fichas.soporte.crear',
        'soporte.fichas.soporte.generar.pdf',
      ],
    },
  }),
}));
vi.mock('../api/fichas-soporte-api', async () => {
  const actual = await vi.importActual<typeof import('../api/fichas-soporte-api')>(
    '../api/fichas-soporte-api',
  );
  return {
    ...actual,
    fichasSoporteApi: {
      ...actual.fichasSoporteApi,
      listar: vi.fn().mockResolvedValue([]),
      crear: vi.fn(),
      detalle: vi.fn(),
      versiones: vi.fn(),
      pdf: vi.fn(),
    },
  };
});
vi.mock('../../inventario/api/inventario-api', () => ({
  inventarioApi: { bienes: vi.fn().mockResolvedValue({ items: [] }) },
}));

describe('FichasSoportePanel', () => {
  it('muestra el detalle y los PDF de soporte en diálogos', async () => {
    const ficha = {
      fichaSoporteTecnicoId: 8,
      fichaPedidoId: 4,
      estado: 'BORRADOR',
      fechaIntervencion: '2026-11-09',
      identificacionManual: 'PC de prueba',
      diagnostico: 'Cable desconectado',
      version: '1',
    };
    vi.mocked(fichasSoporteApi.listar).mockResolvedValueOnce([ficha]);
    vi.mocked(fichasSoporteApi.detalle).mockResolvedValue(ficha);
    vi.mocked(fichasSoporteApi.versiones).mockResolvedValue([
      { versionId: 12, numeroVersion: 1, fechaGeneracion: '2026-11-09' },
    ]);
    vi.mocked(fichasSoporteApi.pdf).mockResolvedValue({ versionId: 13, numeroVersion: 2 });
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient()}>
          <FichasSoportePanel fichaPedidoId={4} estado="EN_PROCESO" requiere />
        </QueryClientProvider>
      </MemoryRouter>,
    );

    const generate = await screen.findByRole('button', { name: 'Generar PDF' });
    generate.focus();
    fireEvent.click(generate);
    const previewTitle = 'Vista previa de Ficha de Soporte';
    const generatedPreview = await screen.findByRole('dialog', { name: previewTitle });
    expect(generatedPreview).toBeVisible();
    expect(within(generatedPreview).getByTitle(previewTitle)).toHaveAttribute(
      'src',
      '/api/v1/fichas-soporte/8/versiones/13/archivo',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Listo' }));

    const detail = await screen.findByRole('button', { name: 'Detalle' });
    detail.focus();
    fireEvent.click(detail);
    expect(
      await screen.findByRole('dialog', { name: 'Ficha de Soporte Técnico #8' }),
    ).toBeVisible();
    expect(await screen.findByText('Diagnóstico: Cable desconectado')).toBeVisible();
    const savedVersion = await screen.findByRole('button', { name: 'Ver PDF versión 1' });
    savedVersion.focus();
    fireEvent.click(savedVersion);
    const savedPreview = await screen.findByRole('dialog', { name: previewTitle });
    expect(savedPreview).toBeVisible();
    expect(within(savedPreview).getByTitle(previewTitle)).toHaveAttribute(
      'src',
      '/api/v1/fichas-soporte/8/versiones/12/archivo',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Listo' }));
    expect(
      await screen.findByRole('dialog', { name: 'Ficha de Soporte Técnico #8' }),
    ).toBeVisible();
  });

  it('muestra en el diálogo el motivo de un guardado rechazado', async () => {
    vi.mocked(fichasSoporteApi.crear).mockRejectedValueOnce(
      new ApiError(422, 'La FP debe estar en proceso y requerir Ficha de Soporte.'),
    );
    const trigger = document.createElement('button');
    document.body.append(trigger);
    trigger.focus();
    render(
      <MemoryRouter>
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <FichasSoportePanel fichaPedidoId={4} estado="EN_PROCESO" requiere />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Crear Ficha de Soporte' }));
    fireEvent.change(screen.getByLabelText(/Identificación manual/), {
      target: { value: 'PC de prueba' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }));
    expect(
      await screen.findByText('La FP debe estar en proceso y requerir Ficha de Soporte.'),
    ).toBeInTheDocument();
    expect(fichasSoporteApi.crear).toHaveBeenCalledWith(
      4,
      expect.objectContaining({ identificacionManual: 'PC de prueba' }),
    );
  });
});
