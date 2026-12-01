import { describe, expect, it, vi } from 'vitest';
import { PdfFichaSoporteGenerator } from '../src/modules/fichas-pedido/infrastructure/pdf-ficha-soporte.generator';
import { plantillaSoporte } from '../src/modules/fichas-pedido/infrastructure/plantilla-soporte';
import { generarPdfInstitucional } from '../src/modules/fichas-pedido/infrastructure/pdf-institucional';

vi.mock('../src/modules/fichas-pedido/infrastructure/pdf-institucional', () => ({
  generarPdfInstitucional: vi.fn().mockResolvedValue(Buffer.from('%PDF-')),
}));

describe('PDF provisional de Ficha de Soporte', () => {
  it('genera con el renderizador institucional y conserva los datos del soporte', async () => {
    const data = { numeroDocumento: 'FP-1', numeroExpediente: 'EXP-1' };
    expect((await new PdfFichaSoporteGenerator().generar(data)).toString()).toBe('%PDF-');
    const render = vi.mocked(generarPdfInstitucional).mock.calls[0]![0];
    const html = render({
      gobierno: 'data:image/png;base64,AA==',
      hospital: 'data:image/png;base64,AA==',
    });
    expect(html).toContain('FP-1');
    expect(html).toContain('EXP-1');
    expect(html).toContain('logo-hospital');
    expect(html).toContain('class="registro"');
    expect(html).toContain('class="datos formato"');
  });

  it('conserva tildes, escapa HTML y muestra el día civil SQL sin restar horas', () => {
    for (const fecha of ['2026-10-29', new Date('2026-10-29T00:00:00Z')]) {
      const html = plantillaSoporte({
        fechaIntervencion: fecha,
        unidadNombre: 'DIRECCIÓN',
        responsableBien: 'María Pérez',
        tipoBienNombre: 'Informático',
        codigoInventario: '00008',
        codigoPatrimonial: '74088187',
        marcaNombre: 'HP',
        modeloBienNombre: 'ProDesk 400',
        numeroSerie: 'MXL641353G',
        condicionBien: 'INOPERATIVO',
        estadoTecnicoBien: 'MALO_POR_REPARAR',
        diagnostico: '<script>alert(1)</script>\nRevisión técnica & diagnóstico',
      });
      expect(html).toContain('29 de octubre de 2026');
      expect(html).toContain('DIRECCIÓN');
      expect(html).toContain('Revisión técnica &amp; diagnóstico');
      expect(html).toContain('&lt;script&gt;');
      expect(html).not.toContain('<script>');
      expect(html).not.toContain('GMT');
      expect(html).toContain('CÓDIGO DE INVENTARIO');
      expect(html).toContain('74088187');
      expect(html).toContain('Malo por reparar');
      expect(html).toContain('RESP. DE SOPORTE TÉCNICO');
    }
  });

  it('conserva texto largo y declara paginación sin recortar el contenido', () => {
    const texto = 'Diagnóstico extenso de revisión técnica. '.repeat(200);
    expect(plantillaSoporte({ diagnostico: texto })).toContain(texto.trim());
    expect(plantillaSoporte({ fechaIntervencion: 'inválida' })).toContain('No consignada');
  });
});
