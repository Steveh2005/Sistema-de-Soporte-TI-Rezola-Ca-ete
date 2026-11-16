import { encabezadoInstitucional, escaparHtml, type LogosInstitucionales } from './html-documental';

function fechaCivil(value: unknown): string {
  // SQL DATE llega como medianoche UTC: conservar el día civil en cualquier zona horaria.
  const fecha =
    value instanceof Date
      ? value
      : typeof value === 'string'
        ? new Date(`${value.slice(0, 10)}T00:00:00Z`)
        : null;
  return fecha && !Number.isNaN(fecha.getTime())
    ? new Intl.DateTimeFormat('es-PE', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(fecha)
    : 'No consignada';
}

export function plantillaSoporte(
  data: Record<string, unknown>,
  logos?: LogosInstitucionales,
): string {
  const texto = (key: string) => escaparHtml(String(data[key] ?? '').trim() || 'No consignado');
  const secciones = [
    ['Problema reportado', 'problemaReportado'],
    ['Diagnóstico técnico', 'diagnostico'],
    ['Trabajo realizado', 'trabajoRealizado'],
    ['Solución o resultado', 'solucionResultado'],
    ['Observaciones', 'observaciones'],
  ] as const;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Ficha de Soporte Técnico</title>
  <style>
    @page { size: A4; margin: 20mm 25mm 28mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font: 11pt Arial, sans-serif; color: #111; line-height: 1.32; }
    header { display: flex; align-items: center; justify-content: space-between; min-height: 18mm; margin-bottom: 11mm; font-size: 9pt; font-weight: bold; }
    .logo-gobierno { width: 48mm; height: 16mm; object-fit: contain; }
    .logo-hospital { width: 18mm; height: 18mm; object-fit: contain; }
    .identificacion { display: flex; align-items: center; gap: 5mm; justify-content: space-between; margin-bottom: 8mm; break-inside: avoid; }
    h1 { font-size: 12pt; text-decoration: underline; margin: 0; overflow-wrap: anywhere; }
    .registro { flex: 0 0 40mm; border: 1px solid #777; outline: 1mm solid #e5e5e5; padding: 2mm; font: 8pt Georgia, serif; overflow-wrap: anywhere; }
    .datos { width: 100%; border-collapse: collapse; margin-bottom: 6mm; }
    .datos th { width: 44mm; text-align: left; vertical-align: top; font-weight: normal; padding: 0 0 3mm; }
    .datos td { white-space: pre-wrap; overflow-wrap: anywhere; padding-bottom: 3mm; }
    .separador { border: 0; border-top: 1px solid #111; margin: 2mm 0 5mm; }
    section { margin: 0 0 5mm; break-inside: avoid; }
    h2 { font-size: 11pt; margin: 0 0 1.5mm; }
    .contenido { margin: 0 0 0 10mm; white-space: pre-wrap; overflow-wrap: anywhere; orphans: 3; widows: 3; }
    .firma { margin: 11mm 0 0 25mm; height: 35mm; break-inside: avoid; font-size: 9pt; }
  </style></head><body>
  <header>${encabezadoInstitucional(logos)}</header>
  <div class="identificacion"><h1>FICHA DE SOPORTE TÉCNICO</h1>
  <div class="registro">Pedido: ${texto('numeroDocumento')}<br>Expediente: ${texto('numeroExpediente')}</div></div>
  <table class="datos" aria-label="Datos de la intervención">
    <tr><th>DEPENDENCIA</th><td>: ${texto('unidadNombre')}</td></tr>
    <tr><th>FECHA DE INTERVENCIÓN</th><td>: ${fechaCivil(data.fechaIntervencion)}</td></tr>
    <tr><th>EQUIPO O COMPONENTE</th><td>: ${texto('referenciaEquipo')}</td></tr>
    <tr><th>CARACTERÍSTICAS</th><td>: ${texto('caracteristicasManual')}</td></tr>
  </table>
  <hr class="separador">
  ${secciones.map(([titulo, clave]) => `<section><h2>${titulo}</h2><p class="contenido">${texto(clave)}</p></section>`).join('')}
  <div class="firma">${data.firmaSimulada ? '<strong>FIRMA SIMULADA — SIN VALIDEZ LEGAL</strong><br>Prueba técnica de integración; no reemplaza una firma digital institucional.' : 'Pendiente de flujo y firmas institucionales.'}</div>
  </body></html>`;
}
