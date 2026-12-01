import { describe, it, expect } from 'vitest';
import { leerContenidoPedido } from '../src/modules/fichas-pedido/domain/contenido-pedido';
import { plantillaPedido } from '../src/modules/fichas-pedido/infrastructure/plantilla-pedido';

describe('contenido de pedido', () => {
  it('rechaza contenido incompleto y JSON inválido', () => {
    for (const input of ['{', '{}', '{"asunto":" "}'])
      expect(() => leerContenidoPedido(input)).toThrow();
  });
  it('escapa el contenido editable antes de generar HTML', () => {
    const html = plantillaPedido({
      numeroDocumento: '1',
      numeroExpediente: '2',
      registroDocumento: '',
      destinatario: '<script>alert(1)</script>',
      cargoDestinatario: '',
      remitente: '',
      cargoRemitente: '',
      asunto: 'Revisión & diagnóstico',
      lugarFecha: '',
      cuerpo: '',
      equipos: '',
      lema: '',
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('Revisión &amp; diagnóstico');
  });
});
