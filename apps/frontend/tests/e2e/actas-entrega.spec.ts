import { expect, test } from '@playwright/test';

const usuario = process.env.E2E_TEST_USERNAME;
const clave = process.env.E2E_TEST_PASSWORD;
const habilitado = Boolean(usuario && clave);
const unidad = 'E2E_TEST Unidad Fichas';
const ubicacion = 'E2E_TEST Ubicacion Fichas';

test.describe('Actas de Entrega (M13)', () => {
  test.skip(!habilitado, 'Requiere la cuenta E2E autorizada de M08-M13.');

  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/usuario/i).fill(usuario!);
    await page.getByRole('textbox', { name: /contraseña|password/i }).fill(clave!);
    await page.getByRole('button', { name: /iniciar sesión/i }).click();
    await expect(page).toHaveURL(/\/panel/);
  });

  test('Reportes: redirige la ruta base al dashboard operativo', async ({ page }) => {
    await page.goto('/reportes');
    await expect(page).toHaveURL(/\/reportes\/dashboard/);
    await expect(page.getByRole('heading', { name: 'Dashboard operativo' })).toBeVisible();
  });

  test('Actas: expone un PDF provisional descargable', async ({ page }) => {
    const listado = await page.request.get('/api/v1/actas-entrega');
    expect(listado.ok()).toBe(true);
    const actas = (await listado.json()) as Array<{ actaEntregaId: number }>;
    expect(actas.length).toBeGreaterThan(0);
    const pdf = await page.request.get(
      `/api/v1/actas-entrega/${actas[0].actaEntregaId}/pdf-provisional`,
    );
    expect(pdf.ok()).toBe(true);
    expect(pdf.headers()['content-type']).toContain('application/pdf');
    const bytes = await pdf.body();
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    const contenido = bytes.toString('latin1');
    expect(contenido).toContain('ACTA DE ENTREGA');
    expect(contenido).toContain('Datos del personal responsable');
    expect(contenido).toContain('C?DIGO PATRIMONIAL');
  });

  test('M13: crea y lista un borrador con destinos seleccionados por nombre', async ({ page }) => {
    await page.goto('/documentos-y-firma/actas-entrega');
    await page.getByRole('button', { name: 'Nueva acta' }).click();
    await page.locator('input[type="datetime-local"]').fill('2026-10-27T09:30');

    const unidadDestino = page.getByRole('combobox', { name: 'Unidad destino' });
    await unidadDestino.fill(unidad);
    await page.getByRole('option', { name: unidad }).click();

    const ubicacionDestino = page.getByRole('combobox', { name: 'Ubicación destino' });
    await ubicacionDestino.fill(ubicacion);
    await page.getByRole('option', { name: ubicacion }).click();

    await page.getByLabel('Observaciones').fill('Borrador sintético E2E M13.');
    await page.getByRole('button', { name: 'Guardar borrador' }).click();

    await expect(page.getByText(/Acta #\d+ · BORRADOR/).first()).toBeVisible();
    await expect(page.getByText(/No hay actas registradas/)).not.toBeVisible();
  });
});
