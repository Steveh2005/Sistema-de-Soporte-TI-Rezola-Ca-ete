import { plantillaPedido, type ContenidoPedido } from './plantilla-pedido';
import { generarPdfInstitucional } from './pdf-institucional';

export function generarPdfPedido(datos: ContenidoPedido): Promise<Buffer> {
  return generarPdfInstitucional((logos) => plantillaPedido(datos, logos));
}
