import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { z } from 'zod';

const campos = [
  'numeroDocumento', 'registroDocumento', 'numeroExpediente', 'fechaEmision',
  'destinatario', 'cargoDestinatario', 'remitente', 'cargoRemitente', 'asunto', 'atencion', 'cuerpo',
] as const;

export interface DocumentoPedidoExtraido {
  numeroDocumento: string;
  registroDocumento: string;
  numeroExpediente: string;
  fechaEmision: string;
  destinatario: string;
  cargoDestinatario: string;
  remitente: string;
  cargoRemitente: string;
  asunto: string;
  atencion: string;
  cuerpo: string;
  equipos: Array<{ codigo: string; numeroSerie: string; denominacion: string }>;
  confianza: Record<string, number>;
}

const respuestaSchema = z.object({
  numeroDocumento: z.string().max(100),
  registroDocumento: z.string().max(100),
  numeroExpediente: z.string().max(100),
  fechaEmision: z.string().regex(/^$|^\d{4}-\d{2}-\d{2}$/),
  destinatario: z.string().max(200),
  cargoDestinatario: z.string().max(250),
  remitente: z.string().max(200),
  cargoRemitente: z.string().max(250),
  asunto: z.string().max(300),
  atencion: z.string().max(250),
  cuerpo: z.string().max(10000),
  equipos: z.array(z.object({
    codigo: z.string().max(100), numeroSerie: z.string().max(100), denominacion: z.string().max(200),
  })).max(100),
  confianza: z.record(z.string(), z.number().min(0).max(1)),
}).strict();

const responseSchema = {
  type: 'OBJECT',
  properties: {
    numeroDocumento: { type: 'STRING' }, registroDocumento: { type: 'STRING' }, numeroExpediente: { type: 'STRING' }, fechaEmision: { type: 'STRING' },
    destinatario: { type: 'STRING' }, cargoDestinatario: { type: 'STRING' }, remitente: { type: 'STRING' }, cargoRemitente: { type: 'STRING' },
    asunto: { type: 'STRING' }, atencion: { type: 'STRING' }, cuerpo: { type: 'STRING' },
    equipos: { type: 'ARRAY', items: { type: 'OBJECT', properties: { codigo: { type: 'STRING' }, numeroSerie: { type: 'STRING' }, denominacion: { type: 'STRING' } }, required: ['codigo', 'numeroSerie', 'denominacion'] } },
    confianza: { type: 'OBJECT', properties: Object.fromEntries(campos.map((campo) => [campo, { type: 'NUMBER' }])) },
  },
  required: [...campos, 'equipos', 'confianza'],
} as const;

const instruccion = `Eres un extractor estricto de documentos administrativos peruanos. Lee una sola foto.
Devuelve solamente el objeto definido por el esquema; nunca inventes ni completes por contexto.

Reglas de extracción:
- numeroDocumento: código principal centrado, por ejemplo INFORME N°..., OFICIO N°... o MEMORANDO N°.... No uses sellos ni el texto DOC:.
- registroDocumento: solo valor junto a DOC:, REGISTRO: o documento de mesa de partes; omite la etiqueta.
- numeroExpediente: solo valor junto a EXP:, EXPEDIENTE: o registro de expediente; omite la etiqueta. Nunca uses despedidas, fechas de recepción ni número de folio.
- fechaEmision: únicamente la fecha rotulada FECHA del documento, en YYYY-MM-DD. Convierte meses españoles. No uses fecha de sellos de recibido.
- destinatario/cargoDestinatario: valor inmediatamente después de A: y la línea de cargo siguiente.
- remitente/cargoRemitente: valor inmediatamente después de DE: y la línea de cargo siguiente.
- asunto y atencion: únicamente sus renglones rotulados ASUNTO y ATENCIÓN.
- cuerpo: empieza en el primer párrafo después de FECHA y termina antes de “Sin otro particular”, “Atentamente”, firmas, sellos o recepción. No incluyas encabezados, etiquetas A/DE/ASUNTO/ATENCIÓN, tabla ni texto de sellos.
- equipos: una entrada por cada fila de tabla. codigo viene de CODIGO, CÓDIGO 2025, código patrimonial o inventario. numeroSerie viene de SERIE. denominacion viene de DENOMINACIÓN/DESCRIPCIÓN. Si una celda no se lee, cadena vacía.
- Ignora por completo logos, lemas, sellos, firmas, manuscritos, fechas y números de recepción.
- Confianza de 0 a 1 para cada campo: 0 si está vacío, <=0.55 si es dudoso. Conserva acentos y mayúsculas del documento cuando sean legibles.`;

function limpiarLinea(valor: string): string { return valor.replace(/\s+/gu, ' ').trim(); }
function limpiarCuerpo(valor: string): string {
  return valor.replace(/\r\n?/gu, '\n').replace(/[ \t]+\n/gu, '\n').replace(/\n{3,}/gu, '\n\n').trim();
}
function normalizar(data: z.infer<typeof respuestaSchema>): DocumentoPedidoExtraido {
  const confianza = Object.fromEntries(campos.map((campo) => [campo, data.confianza[campo] ?? 0]));
  return {
    numeroDocumento: limpiarLinea(data.numeroDocumento), registroDocumento: limpiarLinea(data.registroDocumento), numeroExpediente: limpiarLinea(data.numeroExpediente), fechaEmision: data.fechaEmision,
    destinatario: limpiarLinea(data.destinatario), cargoDestinatario: limpiarLinea(data.cargoDestinatario), remitente: limpiarLinea(data.remitente), cargoRemitente: limpiarLinea(data.cargoRemitente), asunto: limpiarLinea(data.asunto), atencion: limpiarLinea(data.atencion), cuerpo: limpiarCuerpo(data.cuerpo),
    equipos: data.equipos.map((equipo) => ({ codigo: limpiarLinea(equipo.codigo), numeroSerie: limpiarLinea(equipo.numeroSerie), denominacion: limpiarLinea(equipo.denominacion) })).filter((equipo) => equipo.codigo || equipo.numeroSerie || equipo.denominacion),
    confianza,
  };
}

@Injectable()
export class GeminiDocumentReaderService {
  async extraer(dataUrl: string): Promise<DocumentoPedidoExtraido> {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) throw new ServiceUnavailableException('La lectura inteligente no está configurada.');
    const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) throw new ServiceUnavailableException('La imagen debe ser JPG, PNG o WEBP en formato válido.');
    let response: Response;
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL ?? 'gemini-flash-lite-latest'}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(45_000),
          body: JSON.stringify({
            contents: [{ parts: [{ text: instruccion }, { inline_data: { mime_type: match[1], data: match[2] } }] }],
            generationConfig: { responseMimeType: 'application/json', responseSchema, temperature: 0 },
          }),
        },
      );
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new ServiceUnavailableException('La lectura tardó más de 45 segundos. Intenta nuevamente con una foto más liviana.');
      }
      throw new ServiceUnavailableException('No se pudo conectar con Gemini para leer la imagen.');
    }
    if (!response.ok) {
      const errorBody = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      const detail = errorBody?.error?.message?.replace(/\s+/gu, ' ').trim().slice(0, 300);
      throw new ServiceUnavailableException(
        detail
          ? `Gemini rechazó la lectura (${response.status}): ${detail}`
          : `Gemini rechazó la lectura (${response.status}).`,
      );
    }
    const payload = (await response.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const text = payload.candidates?.[0]?.content?.parts?.find((part) => part.text)?.text;
    if (!text) throw new ServiceUnavailableException('Gemini no devolvió datos legibles.');
    try {
      const parsed = respuestaSchema.safeParse(JSON.parse(text));
      if (!parsed.success) throw new Error('schema');
      return normalizar(parsed.data);
    } catch {
      throw new ServiceUnavailableException('Gemini devolvió una estructura de datos no válida.');
    }
  }
}
