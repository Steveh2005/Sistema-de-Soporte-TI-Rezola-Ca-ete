import { z } from 'zod';
import { FichaPedidoError } from './fichas-pedido.errors';

const obligatorio = (max: number) => z.string().trim().min(1).max(max);
export const contenidoPedidoSchema = z
  .object({
    registroDocumento: z.string().trim().max(100),
    destinatario: obligatorio(200),
    cargoDestinatario: obligatorio(250),
    remitente: obligatorio(200),
    cargoRemitente: obligatorio(250),
    asunto: obligatorio(300),
    atencion: z.string().trim().max(250).optional().default(''),
    lugar: obligatorio(150),
    cuerpo: obligatorio(10000),
    equipos: obligatorio(3000),
    lema: z.string().trim().max(300),
  })
  .strict();
export type DatosPedido = z.infer<typeof contenidoPedidoSchema>;
export function leerContenidoPedido(value: string): DatosPedido {
  try {
    return contenidoPedidoSchema.parse(JSON.parse(value));
  } catch {
    throw new FichaPedidoError(
      'FICHA_PEDIDO_CONTENIDO_INVALIDO',
      'Completa destinatario, remitente, cargos, asunto, lugar, solicitud y equipos dentro de los límites indicados.',
      422,
    );
  }
}
