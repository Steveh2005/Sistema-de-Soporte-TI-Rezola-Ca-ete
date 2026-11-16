import { Injectable } from '@nestjs/common';
import { generarPdfInstitucional } from './pdf-institucional';
import { plantillaBaja } from './plantilla-baja';

@Injectable()
export class PdfFichaBajaGenerator {
  generar(data: Record<string, unknown>): Promise<Buffer> {
    return generarPdfInstitucional((logos) => plantillaBaja(data, logos));
  }
}
