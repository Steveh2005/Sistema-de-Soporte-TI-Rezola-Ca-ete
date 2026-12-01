import { Injectable } from '@nestjs/common';

type Item = Record<string, unknown>;

/** Plantilla provisional basada en el acta física institucional. */
@Injectable()
export class PdfActaEntregaGenerator {
  generar(data: Record<string, unknown>): Buffer {
    const items = (Array.isArray(data.items) ? data.items : []) as Item[];
    const pages = Array.from({ length: Math.max(1, Math.ceil(items.length / 8)) }, (_, page) =>
      this.page(data, items.slice(page * 8, page * 8 + 8), page + 1),
    );
    const objects: string[] = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      `<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    ];
    pages.forEach((content, index) => {
      const pageId = 5 + index * 2;
      objects.push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageId + 1} 0 R >>`,
      );
      objects.push(
        `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
      );
    });
    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    objects.forEach((object, index) => {
      offsets.push(Buffer.byteLength(pdf, 'latin1'));
      pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    });
    const start = Buffer.byteLength(pdf, 'latin1');
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    offsets.slice(1).forEach((offset) => {
      pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
    });
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
    return Buffer.from(pdf, 'latin1');
  }

  private page(data: Record<string, unknown>, items: Item[], page: number): string {
    const parts = ['0.55 w', 'BT'];
    const put = (value: unknown, x: number, y: number, size = 9, bold = false) =>
      parts.push(
        `/${bold ? 'F2' : 'F1'} ${size} Tf`,
        `1 0 0 1 ${x} ${y} Tm (${this.escape(value)}) Tj`,
      );
    const line = (x1: number, y1: number, x2: number, y2: number) =>
      parts.push(`${x1} ${y1} m ${x2} ${y2} l S`);
    const box = (x1: number, y1: number, x2: number, y2: number) => {
      line(x1, y1, x2, y1);
      line(x2, y1, x2, y2);
      line(x2, y2, x1, y2);
      line(x1, y2, x1, y1);
    };

    if (page > 1) {
      put('HOSPITAL REGIONAL DE CAÑETE - REZOLA', 72, 792, 8, true);
      put('ACTA DE ENTREGA - CONTINUACIÓN', 190, 766, 13, true);
      line(72, 758, 540, 758);
      this.table(put, line, box, items, 720);
      parts.push('ET');
      return parts.join('\n');
    }

    put('ACTA DE ENTREGA', 220, 790, 15, true);
    line(72, 778, 540, 778);
    put('UNIDAD DE ESTADÍSTICA E INFORMÁTICA', 72, 754, 11, true);
    put('HOSPITAL REGIONAL DE CAÑETE - REZOLA', 72, 738, 11, true);
    put(this.estadoDocumento(data), 72, 720, 7);
    box(72, 680, 430, 708);
    line(232, 680, 232, 708);
    put('Fecha de Entrega:', 80, 690, 10, true);
    put(this.fecha(data.fechaEntrega), 244, 690, 10);
    put('Datos del personal a entrega:', 72, 654, 10);
    put('Nombres y Apellidos:', 72, 628, 10, true);
    put(data.receptorNombre ?? 'No consignado', 210, 628, 10);
    put('Área o Oficina:', 72, 604, 10, true);
    put(data.ubicacionNombre ?? 'No consignada', 172, 604, 10);
    put('Departamento o Unidad:', 72, 580, 10, true);
    put(data.unidadNombre ?? 'No consignada', 220, 580, 10);
    put('Descripción del dispositivo que se entrega en calidad de préstamo:', 72, 552, 10);
    const bottom = this.table(put, line, box, items, 530);
    put(`Nota del estado del Bien: ${this.status(items)}`, 72, bottom - 30, 10);
    put(`Observaciones: ${data.observaciones ?? 'Sin observaciones'}`, 72, bottom - 54, 9);
    put('Para constancia de lo anterior firman:', 72, bottom - 84, 10);
    this.signatures(put, line, box, data, bottom - 250);
    parts.push('ET');
    return parts.join('\n');
  }

  private table(
    put: (v: unknown, x: number, y: number, s?: number, b?: boolean) => void,
    line: (a: number, b: number, c: number, d: number) => void,
    box: (a: number, b: number, c: number, d: number) => void,
    items: Item[],
    top: number,
  ): number {
    const x = [72, 117, 247, 317, 427, 540],
      header = top - 24,
      bottom = header - Math.max(1, items.length) * 24;
    box(72, bottom, 540, top);
    x.slice(1, -1).forEach((value) => line(value, bottom, value, top));
    line(72, header, 540, header);
    put('ÍTEM', x[0]! + 5, top - 16, 8, true);
    put('CÓDIGO', x[1]! + 5, top - 11, 7, true);
    put('PATRIMONIAL', x[1]! + 5, top - 20, 7, true);
    put('COLOR', x[2]! + 5, top - 16, 8, true);
    put('MODELO', x[3]! + 5, top - 16, 8, true);
    put('SERIE', x[4]! + 5, top - 16, 8, true);
    items.forEach((item, index) => {
      const y = header - 16 - index * 24;
      line(72, header - (index + 1) * 24, 540, header - (index + 1) * 24);
      put(item.secuencia ?? index + 1, 80, y, 8);
      put(item.codigoPatrimonial ?? 'No consignado', 122, y, 8);
      put(item.color ?? 'No consignado', 252, y, 8);
      put(item.modelo ?? item.descripcion ?? 'No consignado', 322, y, 8);
      put(item.serie ?? 'No consignado', 432, y, 8);
    });
    return bottom;
  }

  private signatures(
    put: (v: unknown, x: number, y: number, s?: number, b?: boolean) => void,
    line: (a: number, b: number, c: number, d: number) => void,
    box: (a: number, b: number, c: number, d: number) => void,
    data: Record<string, unknown>,
    bottom: number,
  ) {
    const top = bottom + 150;
    box(72, bottom, 540, top);
    line(306, bottom, 306, top);
    line(72, bottom + 46, 540, bottom + 46);
    put('Quien entrega:', 80, top - 18, 10, true);
    put('Responsable del bien:', 314, top - 18, 10, true);
    put(`Nombre: ${data.entregadorNombre ?? 'No consignado'}`, 80, bottom + 29, 8);
    put('Cargo: Personal de Informática', 80, bottom + 14, 8);
    put(data.firmaEntregador ? 'FIRMA SIMULADA REGISTRADA' : 'Firma pendiente', 80, bottom + 3, 7, true);
    put(`Nombre: ${data.receptorNombre ?? 'No consignado'}`, 314, bottom + 29, 8);
    put(`Área: ${data.unidadNombre ?? 'No consignada'}`, 314, bottom + 14, 8);
    put(data.firmaReceptor ? 'FIRMA SIMULADA REGISTRADA' : 'Firma pendiente', 314, bottom + 3, 7, true);
  }

  private estadoDocumento(data: Record<string, unknown>): string {
    if (data.estado === 'FORMALIZADA') return 'FORMALIZADA EN ENTORNO DE PRUEBAS - FIRMA SIMULADA SIN VALIDEZ LEGAL';
    if (data.estado === 'PREPARADA') return 'PREPARADA PARA FIRMAS - FIRMA SIMULADA SIN VALIDEZ LEGAL';
    return 'BORRADOR - SIN VALIDEZ COMO DOCUMENTO FIRMADO';
  }

  private status(items: Item[]): string {
    const values = [
      ...new Set(items.map((item) => String(item.estadoTecnico ?? '')).filter(Boolean)),
    ];
    return values.length ? values.join(', ') : 'No consignado';
  }
  private fecha(value: unknown): string {
    const date = new Date(String(value));
    return Number.isNaN(date.getTime())
      ? 'No consignada'
      : new Intl.DateTimeFormat('es-PE', {
          timeZone: 'America/Lima',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        }).format(date);
  }
  private escape(value: unknown): string {
    return String(value ?? 'No consignado')
      .replace(/[^\x20-\xFF]/g, '?')
      .replace(/[\\()]/g, '\\$&');
  }
}
