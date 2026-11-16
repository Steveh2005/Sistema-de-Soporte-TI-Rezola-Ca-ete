import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { atencionFichaPedidoApi } from '../api/atencion-ficha-pedido-api';
import { AtencionFichaPedidoPanel } from './atencion-ficha-pedido-panel';

vi.mock('../../auth/hooks/use-current-session', () => ({
  useCurrentSession: () => ({ data: { permisos: ['soporte.fichas.pedido.atender'] } }),
}));
vi.mock('../api/atencion-ficha-pedido-api', () => ({
  atencionFichaPedidoApi: {
    listarIntervenciones: vi.fn(),
    intervenir: vi.fn(),
    confirmar: vi.fn(),
    cerrarSimple: vi.fn(),
  },
}));

it('muestra la intervención guardada si falla el cierre y permite confirmar sin duplicarla', async () => {
  const api = vi.mocked(atencionFichaPedidoApi);
  api.listarIntervenciones.mockResolvedValueOnce([]).mockResolvedValue([
    {
      secuencia: 1,
      fecha: '2026-11-09T15:00:00Z',
      diagnostico: 'Cable desconectado',
      accionesRealizadas: 'Reconexión del cable',
      solucionAplicada: 'Equipo operativo',
    },
  ]);
  api.intervenir.mockResolvedValue({ secuencia: 1 });
  api.confirmar
    .mockRejectedValueOnce(new Error('Debe definir los requisitos de Ficha de Soporte y Baja.'))
    .mockResolvedValueOnce({ estado: 'ATENDIDO' });

  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <AtencionFichaPedidoPanel fichaPedidoId={4} estado="EN_PROCESO" requiereDocumentos />
    </QueryClientProvider>,
  );
  await screen.findByText('Sin intervenciones registradas.');
  fireEvent.change(screen.getByLabelText('Diagnóstico'), {
    target: { value: 'Cable desconectado' },
  });
  fireEvent.change(screen.getByLabelText(/Acciones realizadas/), {
    target: { value: 'Reconexión del cable' },
  });
  fireEvent.change(screen.getByLabelText('Solución aplicada'), {
    target: { value: 'Equipo operativo' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Registrar y confirmar atención' }));

  expect(await screen.findByText(/La intervención quedó registrada/)).toHaveTextContent(
    'Debe definir los requisitos de Ficha de Soporte y Baja.',
  );
  expect(await screen.findByText('Acciones realizadas: Reconexión del cable')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar atención registrada' }));
  expect(await screen.findByText('Atención confirmada. La ficha pasó a ATENDIDO.')).toBeVisible();
  expect(api.intervenir).toHaveBeenCalledTimes(1);
  expect(api.confirmar).toHaveBeenCalledTimes(2);
});

it('registra y cierra una atención simple con un solo comando y vuelve a consultar el historial', async () => {
  const api = vi.mocked(atencionFichaPedidoApi);
  const intervencion = {
    diagnostico: 'Cable desconectado',
    accionesRealizadas: 'Reconexión del cable',
    solucionAplicada: 'Equipo operativo',
  };
  api.listarIntervenciones
    .mockResolvedValueOnce([])
    .mockResolvedValue([{ ...intervencion, secuencia: 1, fecha: '2026-11-09T15:00:00Z' }]);
  api.cerrarSimple.mockResolvedValue({ estado: 'ATENDIDO' });

  render(
    <QueryClientProvider client={new QueryClient()}>
      <AtencionFichaPedidoPanel fichaPedidoId={5} estado="EN_PROCESO" />
    </QueryClientProvider>,
  );
  await screen.findByText('Sin intervenciones registradas.');
  fireEvent.change(screen.getByLabelText(/Diagnóstico/), {
    target: { value: intervencion.diagnostico },
  });
  fireEvent.change(screen.getByLabelText(/Acciones realizadas/), {
    target: { value: intervencion.accionesRealizadas },
  });
  fireEvent.change(screen.getByLabelText(/Solución aplicada/), {
    target: { value: intervencion.solucionAplicada },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Registrar y cerrar atención simple' }));

  expect(await screen.findByText('Atención confirmada. La ficha pasó a ATENDIDO.')).toBeVisible();
  expect(await screen.findByText('Acciones realizadas: Reconexión del cable')).toBeVisible();
  expect(api.cerrarSimple).toHaveBeenCalledWith(5, intervencion);
});
