import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const {
  generarPdfPedido,
} = require('../apps/backend/dist/modules/fichas-pedido/infrastructure/pdf-pedido.js');
const {
  PdfFichaSoporteGenerator,
} = require('../apps/backend/dist/modules/fichas-pedido/infrastructure/pdf-ficha-soporte.generator.js');

// Datos ficticios; no requiere conexión ni modifica la base de datos.
const pedido = {
  numeroDocumento: 'DEMO-001-2026',
  numeroExpediente: 'DEMO-EXP-001',
  registroDocumento: 'DEMO-REG-001',
  destinatario: 'Responsable de Informática (demostración)',
  cargoDestinatario: 'Jefatura de la Unidad de Estadística e Informática',
  remitente: 'Solicitante de prueba',
  cargoRemitente: 'Responsable de la dependencia solicitante',
  asunto: 'Solicito revisión técnica de fotocopiadora',
  lugarFecha: 'San Luis, 07 de septiembre de 2026',
  cuerpo:
    'Por medio del presente me dirijo a usted para saludarle cordialmente y a la vez solicitar la revisión técnica de una fotocopiadora, así como la emisión de un informe técnico sobre su estado actual.',
  equipos: 'FOTOCOPIADORA DE DEMOSTRACIÓN\nCódigo patrimonial: FIC-0001',
  lema: 'Documento de demostración del formato institucional',
};
const soporte = {
  numeroDocumento: pedido.numeroDocumento,
  numeroExpediente: pedido.numeroExpediente,
  unidadNombre: 'DIRECCIÓN DE DEMOSTRACIÓN',
  fechaIntervencion: new Date('2026-10-29T00:00:00Z'),
  referenciaEquipo: 'Fotocopiadora de demostración',
  caracteristicasManual: 'Código patrimonial FIC-0001. Equipo multifunción.',
  problemaReportado: 'La dependencia reporta atascos de papel y copias con líneas.',
  diagnostico:
    'Se realizó la revisión técnica y se identificó desgaste en los rodillos de alimentación.',
  trabajoRealizado:
    'Limpieza de rodillos, inspección del recorrido de papel y pruebas de impresión.',
  solucionResultado:
    'El equipo recuperó la alimentación de papel. Se recomienda programar mantenimiento preventivo.',
  observaciones: 'Datos ficticios para verificar tildes, ñ y distribución del documento.',
};
await mkdir('output/pdf', { recursive: true });
await mkdir('tmp/pdfs', { recursive: true });
await writeFile('output/pdf/pedido-formato-institucional.pdf', await generarPdfPedido(pedido));
await writeFile(
  'output/pdf/soporte-formato-institucional.pdf',
  await new PdfFichaSoporteGenerator().generar(soporte),
);
const largo =
  'Revisión técnica del equipo: diagnóstico y comprobación de alimentación, impresión y funcionamiento.\n'.repeat(
    60,
  );
await writeFile(
  'tmp/pdfs/pedido-extenso.pdf',
  await generarPdfPedido({ ...pedido, cuerpo: largo }),
);
await writeFile(
  'tmp/pdfs/soporte-extenso.pdf',
  await new PdfFichaSoporteGenerator().generar({ ...soporte, diagnostico: largo }),
);
console.log('PDFs de demostración y paginación generados sin acceso a la base de datos.');
