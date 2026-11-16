import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { FichaPedidoForm } from './ficha-pedido-form';
import { fichasPedidoApi, type FichaDetalle } from '../api/fichas-pedido-api';
import FichasPedidoPage from '../pages/fichas-pedido-page';

vi.mock('../../organizacion/api/organizacion-api', () => ({
  organizacionApi: {
    unidades: vi
      .fn()
      .mockResolvedValue({
        items: [{ unidadId: 2, nombreOficial: 'Unidad de prueba', estado: 'ACTIVA' }],
      }),
  },
}));
vi.mock('../api/fichas-pedido-api', () => ({
  fichasPedidoApi: {
    crear: vi.fn().mockResolvedValue({ fichaPedidoId: 1, version: 'v1' }),
    actualizar: vi.fn().mockResolvedValue({ fichaPedidoId: 1, version: 'v2' }),
    listar: vi.fn().mockResolvedValue({ items: [], pagination: { totalPages: 0 } }),
  },
}));
vi.mock('../../auth/hooks/use-current-session', () => ({
  useCurrentSession: () => ({
    data: { permisos: ['soporte.fichas.pedido.consultar', 'soporte.fichas.pedido.crear'] },
  }),
}));

function mount(element: React.ReactNode) {
  const trigger = document.createElement('button');
  document.body.append(trigger);
  trigger.focus();
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>{element}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('elaboración de Ficha de Pedido', () => {
  it('ofrece el formato institucional vacío y permite registrar un archivo externo', async () => {
    mount(<FichaPedidoForm open onClose={vi.fn()} />);
    await waitFor(() =>
      expect(screen.getByLabelText('Elaborar pedido y generar PDF')).toBeChecked(),
    );
    expect(screen.getByLabelText(/^A: destinatario/)).toHaveValue('');
    expect(screen.getByLabelText(/^Registro de documento/)).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Elaborar pedido y generar PDF'));
    expect(screen.queryByLabelText(/^A: destinatario/)).not.toBeInTheDocument();
    expect(screen.getByText('El documento principal es obligatorio.')).toBeInTheDocument();
  });

  it('recupera y envía el contenido editado junto a su versión sin adjunto externo', async () => {
    const contenidoPedido = {
      registroDocumento: 'REG-1',
      destinatario: 'Responsable de prueba',
      cargoDestinatario: 'Jefatura',
      remitente: 'Solicitante de prueba',
      cargoRemitente: 'Responsable',
      asunto: 'Revisión técnica',
      lugar: 'San Luis',
      cuerpo: 'Solicito revisión técnica.',
      equipos: 'Fotocopiadora\nCódigo patrimonial: FIC-001',
      lema: '',
    };
    const detail = {
      fichaPedidoId: 1,
      numeroDocumento: 'PED-001',
      numeroExpediente: 'EXP-001',
      fechaEmision: '2026-10-29',
      unidadSolicitante: { unidadId: 2, nombre: 'Unidad de prueba' },
      version: 'version-original',
      contenidoPedido,
    } as FichaDetalle;
    const onClose = vi.fn();
    mount(<FichaPedidoForm open detail={detail} onClose={onClose} />);
    await waitFor(() =>
      expect(screen.getByLabelText(/^A: destinatario/)).toHaveValue('Responsable de prueba'),
    );
    expect(screen.getByLabelText('Elaborar pedido y generar PDF')).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Asunto/), {
      target: { value: 'Revisión & diagnóstico' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(fichasPedidoApi.actualizar).toHaveBeenCalled());
    const form = vi.mocked(fichasPedidoApi.actualizar).mock.calls[0]![1];
    expect(form.get('version')).toBe('version-original');
    expect(JSON.parse(String(form.get('contenidoPedido')))).toEqual({
      ...contenidoPedido,
      asunto: 'Revisión & diagnóstico',
    });
    expect(form.has('archivo')).toBe(false);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('permite entrar con los permisos canónicos del backend', async () => {
    mount(<FichasPedidoPage />);
    expect(await screen.findByRole('button', { name: 'Nueva ficha' })).toBeInTheDocument();
    expect(screen.queryByText(/No tienes permiso/)).not.toBeInTheDocument();
    await waitFor(() => expect(fichasPedidoApi.listar).toHaveBeenCalled());
  });
});
