import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import type { LogosInstitucionales } from './html-documental';

/** PDFs provisionales: recursos locales, scripts y conexiones externas deshabilitados. */
export async function generarPdfInstitucional(
  plantilla: (logos: LogosInstitucionales) => string,
): Promise<Buffer> {
  const [gobierno, hospital] = await Promise.all(
    ['gobierno-regional.png', 'hospital-rezola.png'].map(
      async (nombre) =>
        `data:image/png;base64,${(await readFile(resolve(__dirname, '../../../../assets/branding', nombre))).toString('base64')}`,
    ),
  );
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ javaScriptEnabled: false });
    await page.route('**/*', (route) => route.abort());
    await page.setContent(plantilla({ gobierno: gobierno!, hospital: hospital! }), {
      waitUntil: 'load',
    });
    await page.evaluate('document.fonts.ready');
    return await page.pdf({
      format: 'A4',
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: `<div style="width:100%;margin:0 25mm;border-top:1px solid #333;padding-top:3mm;text-align:center;font:8px Arial;color:#333;">HOSPITAL REGIONAL DE CAÑETE - REZOLA<br>DOCUMENTO PROVISIONAL - PENDIENTE DE FIRMA<br>Página <span class="pageNumber"></span> de <span class="totalPages"></span></div>`,
    });
  } finally {
    await browser.close();
  }
}
