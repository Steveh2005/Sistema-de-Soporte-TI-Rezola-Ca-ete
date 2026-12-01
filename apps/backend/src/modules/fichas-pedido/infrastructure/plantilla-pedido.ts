import { escaparHtml, encabezadoInstitucional, type LogosInstitucionales } from './html-documental';

/** Contenido documental editable; los nombres y cargos no otorgan autoridad. */
export interface ContenidoPedido {
  numeroDocumento: string;
  numeroExpediente: string;
  registroDocumento: string;
  destinatario: string;
  cargoDestinatario: string;
  remitente: string;
  cargoRemitente: string;
  asunto: string;
  atencion?: string;
  lugarFecha: string;
  cuerpo: string;
  equipos: string;
  lema: string;
}

export function plantillaPedido(datos: ContenidoPedido, logos?: LogosInstitucionales): string {
  const d = Object.fromEntries(
    Object.entries(datos).map(([k, v]) => [k, escaparHtml(v)]),
  ) as unknown as ContenidoPedido;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Pedido ${d.numeroDocumento}</title>
  <style>
  @page { size: A4; margin: 20mm 25mm 28mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 11pt Arial, sans-serif; color: #111; line-height: 1.3; }
  header { display: flex; align-items: center; justify-content: space-between; min-height: 18mm; margin-bottom: 8mm; font-size: 9pt; font-weight: bold; }
  .logo-gobierno { width: 48mm; height: 16mm; object-fit: contain; }
  .logo-hospital { width: 18mm; height: 18mm; object-fit: contain; }
  .lema { text-align: center; font-family: Georgia, serif; font-weight: bold; margin-bottom: 13mm; white-space: pre-wrap; overflow-wrap: anywhere; }
  .identificacion { display: flex; align-items: center; gap: 5mm; justify-content: space-between; margin-bottom: 8mm; break-inside: avoid; }
  .registro { flex: 0 0 37mm; border: 1px solid #777; outline: 1mm solid #e5e5e5; padding: 2mm; font: 8pt Georgia, serif; overflow-wrap: anywhere; }
  h1 { font-size: 11pt; text-decoration: underline; margin: 0; overflow-wrap: anywhere; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 5mm; }
  th { text-align: left; width: 23mm; vertical-align: top; font-weight: normal; }
  td { white-space: pre-wrap; overflow-wrap: anywhere; padding-bottom: 3mm; }
  tr { break-inside: avoid; }
  .cargo { display: block; padding-left: 3mm; }
  .cuerpo { border-top: 1px solid; padding-top: 5mm; text-align: justify; white-space: pre-wrap; overflow-wrap: anywhere; text-indent: 25mm; orphans: 3; widows: 3; }
  .equipos { padding-left: 8mm; margin: 5mm 12mm; }
  .equipos li { padding-left: 1mm; margin-bottom: 1mm; white-space: pre-wrap; overflow-wrap: anywhere; break-inside: avoid; }
  .equipos li::marker { content: '✓  '; }
  .cierre { margin-left: 25mm; break-inside: avoid; }
  .firma { height: 40mm; }
  </style></head><body>
  <header>${encabezadoInstitucional(logos)}</header>
  ${d.lema ? `<div class="lema">${d.lema}</div>` : ''}
  <div class="identificacion"><h1>PEDIDO N.º ${d.numeroDocumento}</h1>
  <div class="registro">Reg. Doc.: ${d.registroDocumento}<br>Reg. Exp.: ${d.numeroExpediente}</div></div>
  <table><tr><th>A</th><td>: <strong>${d.destinatario}</strong><span class="cargo">${d.cargoDestinatario}</span></td></tr>
  <tr><th>DE</th><td>: <strong>${d.remitente}</strong><span class="cargo">${d.cargoRemitente}</span></td></tr>
  <tr><th>ASUNTO</th><td>: ${d.asunto}</td></tr>
  ${d.atencion ? `<tr><th>ATENCIÓN</th><td>: ${d.atencion}</td></tr>` : ''}
  <tr><th>FECHA</th><td>: ${d.lugarFecha}</td></tr></table>
  <div class="cuerpo">${d.cuerpo}</div><ul class="equipos">${d.equipos
    .split(/\r?\n/)
    .filter((linea) => linea.trim())
    .map((linea) => `<li>${linea}</li>`)
    .join('')}</ul>
  <div class="cierre"><p>Es todo lo que solicito a usted, para su atención y fines pertinentes.</p>
  <p>Atentamente;</p><div class="firma" aria-label="Espacio para firma manuscrita"></div></div>
  </body></html>`;
}
