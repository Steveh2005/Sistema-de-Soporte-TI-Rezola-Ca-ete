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
  const etiqueta = (key: string) => {
    const value = String(data[key] ?? '').trim();
    const labels: Record<string, string> = {
      OPERATIVO: 'Operativo',
      INOPERATIVO: 'Inoperativo',
      BUENO: 'Bueno',
      REGULAR: 'Regular',
      MALO_POR_REPARAR: 'Malo por reparar',
      MALO_PARA_BAJA: 'Malo para baja',
    };
    return escaparHtml((labels[value] ?? value.replaceAll('_', ' ')) || 'No consignado');
  };
  const secciones = [
    ['Problema reportado', 'problemaReportado'],
    ['Diagnóstico técnico', 'diagnostico'],
    ['Trabajo realizado', 'trabajoRealizado'],
    ['Solución o resultado', 'solucionResultado'],
    ['Observaciones', 'observaciones'],
  ] as const;
  const firmaSimulada = data.firmaSimulada
    ? `<div class="sello-firma" style="left:${Number(data.firmaX ?? 50)}%;top:${Number(data.firmaY ?? 72)}%">${String(data.firmaDataUrl ?? '').startsWith('data:image/png;base64,') ? `<img src="${data.firmaDataUrl}" alt="Firma simulada" />` : ''}<strong>✓ FIRMA SIMULADA · SIN VALIDEZ LEGAL</strong></div>`
    : '';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Ficha de Soporte Técnico</title>
  <style>
    @page { size: A4; margin: 13mm 14mm 18mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font: 8.5pt Arial, sans-serif; color: #111; line-height: 1.22; }
    header { display: flex; align-items: center; justify-content: space-between; min-height: 16mm; margin-bottom: 4mm; font-size: 8pt; font-weight: bold; }
    .logo-gobierno { width: 48mm; height: 15mm; object-fit: contain; }
    .logo-hospital { width: 18mm; height: 18mm; object-fit: contain; }
    .identificacion { display: grid; grid-template-columns: 1fr 31mm; align-items: stretch; gap: 3mm; margin-bottom: 3mm; break-inside: avoid; }
    h1 { font-size: 10pt; text-align: center; text-decoration: underline; margin: 0; align-self: center; overflow-wrap: anywhere; }
    .registro { border: 1px solid #111; padding: 1.4mm; text-align: center; font-weight: bold; overflow-wrap: anywhere; }
    .registro strong { display:block; font-size: 7pt; }
    .formato { width: 100%; border-collapse: collapse; margin-bottom: 2.5mm; break-inside: avoid; }
    .formato th,.formato td { border: 1px solid #111; padding: 1.2mm 1.5mm; vertical-align: middle; overflow-wrap:anywhere; }
    .formato th { font-size: 7.5pt; text-align:left; }
    .titulo-seccion { font-weight:bold; margin: 2.5mm 0 1mm; font-size: 8.5pt; }
    .contenido { min-height: 15mm; border: 1px solid #111; padding: 2mm; margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; orphans: 3; widows: 3; }
    .firma { display:grid; grid-template-columns:repeat(3,1fr); gap:5mm; margin-top:8mm; break-inside: avoid; }
    .firma div { min-height:16mm; border-top:1px solid #111; text-align:center; padding-top:1.5mm; font-size:7.5pt; font-weight:bold; }
    .firma small { display:block; margin-top:1mm; font-weight:normal; }
    .sello-firma { position: fixed; width: 46mm; border: 1px solid #087f5b; color: #087f5b; padding: .7mm; text-align: center; font: 5pt/1.1 Arial, sans-serif; transform: translate(-50%, -50%) rotate(-1deg); background: rgba(255,255,255,.92); }
    .sello-firma strong { display: block; white-space: nowrap; }
    .sello-firma img { display: block; width: 38mm; height: 9mm; object-fit: contain; margin: 0 auto .3mm; }
  </style></head><body>
  <header>${encabezadoInstitucional(logos)}</header>
  <div class="identificacion"><h1>FICHA DE SOPORTE TÉCNICO<br><span style="font-size:7pt;font-weight:normal;text-decoration:none">Pedido: ${texto('numeroDocumento')} · Expediente: ${texto('numeroExpediente')}</span></h1>
  <div class="registro"><strong>FECHA</strong>${fechaCivil(data.fechaIntervencion)}</div></div>
  <table class="datos formato" aria-label="Datos de la intervención">
    <tr><th style="width:31mm">UNIDAD ORGÁNICA</th><td colspan="3">${texto('unidadNombre')}</td></tr>
    <tr><th>RESPONSABLE DEL BIEN</th><td>${texto('responsableBien')}</td><th style="width:30mm">CARGO / DEPENDENCIA</th><td>${texto('cargoResponsable')}</td></tr>
    <tr><th>AMBIENTE</th><td colspan="3">${texto('ambienteBien')}</td></tr>
    <tr><th>TIPO DEL BIEN</th><td colspan="3">${texto('tipoBienNombre')}</td></tr>
  </table>
  <div class="titulo-seccion">I. DETALLE TÉCNICO</div>
  <table class="formato"><tr><th>CÓDIGO DE INVENTARIO</th><th>CÓDIGO PATRIMONIAL</th><th>DESCRIPCIÓN</th><th>MARCA</th><th>MODELO</th><th>SERIE</th></tr>
  <tr><td>${texto('codigoInventario')}</td><td>${texto('codigoPatrimonial')}</td><td>${texto('referenciaEquipo')}</td><td>${texto('marcaNombre')}</td><td>${texto('modeloBienNombre')}</td><td>${texto('numeroSerie')}</td></tr></table>
  <div class="titulo-seccion">II. CONDICIÓN DEL BIEN</div>
  <table class="formato"><tr><td>${etiqueta('condicionBien')}</td><th style="width:33mm">ESTADO TÉCNICO</th><td>${etiqueta('estadoTecnicoBien')}</td></tr></table>
  ${secciones.map(([titulo, clave], index) => `<section><div class="titulo-seccion">${['III.', 'IV.', 'V.', 'VI.', 'VII.'][index]} ${titulo.toUpperCase()}</div><p class="contenido">${texto(clave)}</p></section>`).join('')}
  <div class="firma"><div>RESP. DE SOPORTE TÉCNICO<small>${texto('elaboradorNombre')}</small></div><div>JEFE DE LA UNIDAD DE ESTADÍSTICA E INFORMÁTICA<small>Pendiente de flujo institucional</small></div><div>ÁREA USUARIA<small>Pendiente de flujo institucional</small></div></div>${firmaSimulada}
  </body></html>`;
}
