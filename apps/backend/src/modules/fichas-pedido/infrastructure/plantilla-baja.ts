import { encabezadoInstitucional, escaparHtml, type LogosInstitucionales } from './html-documental';

const tipos = [
  'Informático',
  'Comunicación',
  'Biomédico',
  'Eléctrico, electrónico y electromecánico',
  'Mobiliario',
  'Mobiliario clínico',
];
const condiciones = [
  ['OPERATIVO', 'Operativo'],
  ['INOPERATIVO', 'Inoperativo'],
] as const;
const estados = [
  ['BUENO', 'Bueno'],
  ['REGULAR', 'Regular'],
  ['MALO_POR_REPARAR', 'Malo por reparar'],
  ['MALO_PARA_BAJA', 'Malo para baja'],
] as const;
const recomendaciones = [
  ['DAR_DE_BAJA', 'Dar de baja'],
  ['RECUPERAR', 'Recuperar'],
  ['REASIGNAR', 'Reasignar'],
] as const;
const causales = [
  ['EXCEDENCIA', 'Estado de excedencia'],
  ['OBSOLESCENCIA_TECNICA', 'Obsolescencia técnica'],
  ['REPARACION_ONEROSA', 'Mantenimiento o reparación onerosa'],
  ['SINIESTRO_DESTRUCCION', 'Siniestro o destrucción'],
  ['REPOSICION', 'Reposición'],
  ['CHATARRA', 'Estado de chatarra'],
  ['RAEE', 'Residuos de aparatos eléctricos y electrónicos (RAEE)'],
  ['OTROS', 'Otros (especificar)'],
] as const;

const texto = (valor: unknown) => escaparHtml(String(valor ?? '').trim() || 'No consignado');
const normalizarTipo = (valor: string) =>
  valor
    .trim()
    .toLocaleLowerCase('es-PE')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');

function categoriaTipoBien(valor: string): string | null {
  const tipo = normalizarTipo(valor);
  if (!tipo) return null;
  if (/monitor|computador|computadora|pc|laptop|notebook|servidor|impresora|escaner|scanner|tablet|cpu/.test(tipo)) return 'Informático';
  if (/telefono|celular|radio|router|switch|comunicacion|access point|punto de acceso/.test(tipo)) return 'Comunicación';
  if (/biomed|electrocard|ecogra|esteriliz|bomba de infusion|monitor de signos/.test(tipo)) return 'Biomédico';
  if (/ups|estabilizador|generador|aire acondicionado|electrico|electronico|electromecanico/.test(tipo)) return 'Eléctrico, electrónico y electromecánico';
  if (/camilla|cama clinica|silla de ruedas|mobiliario clinico/.test(tipo)) return 'Mobiliario clínico';
  if (/mueble|escritorio|silla|mesa|armario|archivador|estante|mobiliario/.test(tipo)) return 'Mobiliario';
  return null;
}

function fechaCivil(valor: unknown): string {
  const fecha =
    valor instanceof Date
      ? valor
      : typeof valor === 'string'
        ? new Date(`${valor.slice(0, 10)}T00:00:00Z`)
        : null;
  return fecha && !Number.isNaN(fecha.getTime())
    ? new Intl.DateTimeFormat('es-PE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(fecha)
    : 'No consignada';
}

const casilla = (marcada: boolean) =>
  `<span class="casilla" aria-label="${marcada ? 'Marcada' : 'Sin marcar'}">${marcada ? 'X' : ''}</span>`;
const opciones = (lista: ReadonlyArray<readonly [string, string]>, seleccion: unknown) =>
  lista
    .map(
      ([codigo, nombre]) => `<span class="opcion">${nombre}${casilla(codigo === seleccion)}</span>`,
    )
    .join('');

export function plantillaBaja(data: Record<string, unknown>, logos?: LogosInstitucionales): string {
  const bien = (data.contextoBien ?? {}) as Record<string, unknown>;
  const tipoRegistrado = String(bien.tipo ?? '');
  const categoriaRegistrada = categoriaTipoBien(tipoRegistrado);
  const seleccionadas = new Map<unknown, unknown>(
    (Array.isArray(data.causales) ? data.causales : []).map(({ codigo, detalleOtros }) => [
      codigo,
      detalleOtros,
    ]),
  );
  const firmas = Array.isArray(data.firmasSimuladas)
    ? data.firmasSimuladas as Array<Record<string, unknown>>
    : data.firmaSimulada
      ? [{ firmaDataUrl: data.firmaDataUrl, firmaX: data.firmaX, firmaY: data.firmaY }]
      : [];
  const firmaSimulada = firmas
    .map((firma) => `<div class="sello-firma" style="left:${Number(firma.firmaX ?? 50)}%;top:${Number(firma.firmaY ?? 86)}%">${String(firma.firmaDataUrl ?? '').startsWith('data:image/png;base64,') ? `<img src="${firma.firmaDataUrl}" alt="Firma simulada" />` : ''}<strong>✓ FIRMA SIMULADA · SIN VALIDEZ LEGAL</strong></div>`)
    .join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Ficha Técnica Individualizada del Bien para Baja</title>
  <style>
    @page { size: A4; margin: 6mm 13mm 7mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #111; font: 8.5pt/1.18 Arial, sans-serif; overflow-wrap: anywhere; }
    header { display: flex; justify-content: space-between; align-items: center; min-height: 12mm; }
    .logo-gobierno { width: 46mm; height: 12mm; object-fit: contain; object-position: left center; }
    .logo-hospital { width: 13mm; height: 13mm; object-fit: contain; }
    h1 { font-size: 11pt; text-align: center; border-block: 1px solid; padding: 2mm 0; margin: 2mm 0 1mm; }
    h2 { font-size: 9pt; margin: 0 0 1.4mm; break-after: avoid; }
    section { margin-top: 1.5mm; }
    .aviso { text-align: center; font-size: 7.5pt; font-weight: bold; margin: 0 0 2mm; }
    .cabecera { display: flex; gap: 5mm; align-items: center; margin-bottom: 2mm; }
    .cabecera table:first-child { flex: 1; }
    .fecha { width: 30mm; text-align: center; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #222; padding: .85mm 1.5mm; }
    .datos th { width: 32mm; text-align: left; }
    .referencia { margin: 1mm 0 0; font-size: 8pt; }
    .tecnico { table-layout: fixed; text-align: center; font-size: 8pt; }
    .tecnico thead th { background: #f2f2f2; }
    tr { break-inside: avoid; }
    .opciones { display: flex; flex-wrap: wrap; gap: 1.5mm 5mm; }
    .opcion { display: inline-flex; gap: 1.5mm; align-items: center; }
    .casilla { border: 1px solid; display: inline-block; flex: none; width: 4mm; height: 4mm; text-align: center; font: bold 8pt/3.5mm Arial; }
    .texto { border: 1px solid #222; padding: 2mm; min-height: 12mm; white-space: pre-wrap; orphans: 2; widows: 2; }
    .nota { margin: 1mm 0 0; white-space: pre-wrap; }
    .causales td:last-child { width: 11mm; text-align: center; }
    .causales td { padding: .4mm 1.5mm; }
    .firmas { display: flex; gap: 4mm; break-inside: avoid; padding-top: 2mm; margin-top: 1mm; }
    .firmas div { flex: 1; min-height: 10mm; border: 1px solid #222; padding: 6mm 1mm 1mm; text-align: center; font: bold 7pt Arial; }
    .sello-firma { position: fixed; width: 46mm; border: 1px solid #087f5b; color: #087f5b; padding: .7mm; text-align: center; font: 5pt/1.1 Arial, sans-serif; transform: translate(-50%, -50%) rotate(-1deg); background: rgba(255,255,255,.92); }
    .sello-firma strong { display: block; white-space: nowrap; }
    .sello-firma img { display: block; width: 38mm; height: 9mm; object-fit: contain; margin: 0 auto .3mm; }
  </style></head><body>
  <header>${encabezadoInstitucional(logos)}</header>
  <h1>FORMATO DE FICHA TÉCNICA INDIVIDUALIZADA DEL BIEN - PARA BAJA</h1>
  <p class="aviso">${firmas.length ? 'FIRMA SIMULADA - SIN VALIDEZ LEGAL' : 'BORRADOR DE PRUEBA - NO VÁLIDO COMO DOCUMENTO FIRMADO'}</p>
  <div class="cabecera">
    <table class="datos"><tr><th scope="row">Unidad orgánica</th><td>Unidad de Estadística e Informática</td></tr></table>
    <table class="fecha"><tr><th scope="col">FECHA</th></tr><tr><td>${fechaCivil(data.fechaEvaluacion)}</td></tr></table>
  </div>
  <h2>USUARIO RESPONSABLE DEL BIEN</h2>
  <table class="datos">
    <tr><th scope="row">Responsable</th><td>${texto(bien.responsable)}</td></tr>
    <tr><th scope="row">Dependencia</th><td>${texto(bien.unidad)}</td></tr>
    <tr><th scope="row">Ambiente</th><td>${texto(bien.ambiente)}</td></tr>
  </table>
  <p class="referencia">Pedido: ${texto(data.numeroDocumento)} · Expediente: ${texto(data.numeroExpediente)}</p>
  <section><h2>I. TIPO DEL BIEN</h2>
    <div class="opciones">${tipos.map((tipo) => `<span class="opcion">${tipo}${casilla(tipo === categoriaRegistrada)}</span>`).join('')}</div>
    <p class="referencia">Tipo registrado: ${texto(bien.tipo)}</p>
  </section>
  <section><h2>II. DETALLE TÉCNICO</h2>
    <table class="tecnico"><thead>
      <tr><th rowspan="2">Inventario</th><th rowspan="2" style="width:21%">Descripción</th><th colspan="5">Detalle técnico</th><th rowspan="2" style="width:13%">Fecha de adquisición</th></tr>
      <tr><th>Marca</th><th>Modelo</th><th>Serie</th><th>Dimensión</th><th>Color</th></tr>
    </thead><tbody><tr>
      <td>${texto(bien.inventario)}</td><td>${texto(bien.descripcion ?? data.referenciaObjeto)}</td>
      <td>${texto(bien.marca)}</td><td>${texto(bien.modelo)}</td><td>${texto(bien.serie)}</td>
      <td>${texto(bien.dimension)}</td><td>${texto(bien.color)}</td><td>${fechaCivil(bien.fechaAdquisicion)}</td>
    </tr></tbody></table>
  </section>
  <section><h2>III. CONDICIÓN DEL BIEN</h2><div class="opciones">${opciones(condiciones, bien.condicion)}</div></section>
  <section><h2>IV. ESTADO DEL BIEN</h2><div class="opciones">${opciones(estados, bien.estadoTecnico)}</div></section>
  <section><h2>V. FUNDAMENTACIÓN</h2>
    <div class="texto">${texto(data.justificacionBaja)}</div>
    ${data.diagnostico ? `<p class="nota"><strong>Diagnóstico técnico:</strong> ${texto(data.diagnostico)}</p>` : ''}
  </section>
  <section><h2>VI. RECOMENDACIÓN</h2><div class="opciones">${opciones(recomendaciones, data.recomendacion)}</div></section>
  <section><h2>VII. CAUSAL DE BAJA</h2>
    <table class="causales" aria-label="Causales de baja"><tbody>
      ${causales
        .map(([codigo, nombre]) => {
          const detalle = seleccionadas.get(codigo);
          return `<tr><td>${nombre}${codigo === 'OTROS' && detalle ? ` · ${texto(detalle)}` : ''}</td><td>${casilla(seleccionadas.has(codigo))}</td></tr>`;
        })
        .join('')}
    </tbody></table>
  </section>
  ${data.observaciones ? `<p class="nota"><strong>Observaciones:</strong> ${texto(data.observaciones)}</p>` : ''}
  <div class="firmas"><div>ESPECIALISTA</div><div>JEFE DE LA UEI</div><div>JEFE DE CONTROL PATRIMONIAL</div></div>${firmaSimulada}
  </body></html>`;
}
