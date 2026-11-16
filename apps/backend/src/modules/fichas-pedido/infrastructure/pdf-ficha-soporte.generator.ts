import { Injectable } from '@nestjs/common';
import { generarPdfInstitucional } from './pdf-institucional';
import { plantillaSoporte } from './plantilla-soporte';

@Injectable()
export class PdfFichaSoporteGenerator {
  generar(data: Record<string, unknown>): Promise<Buffer> {
    return generarPdfInstitucional((logos) => plantillaSoporte(data, logos));
  }
}
