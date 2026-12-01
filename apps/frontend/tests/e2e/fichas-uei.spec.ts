import { expect, test } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const usuario = process.env.E2E_TEST_USERNAME;
const clave = process.env.E2E_TEST_PASSWORD;
const habilitado = Boolean(usuario && clave);

test.describe('Fichas UEI (M08-M11)', () => {
  test.skip(
    !habilitado,
    'Requiere E2E_TEST_USERNAME y E2E_TEST_PASSWORD de una cuenta de pruebas autorizada.',
  );

  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/usuario/i).fill(usuario!);
    await page.getByRole('textbox', { name: /contraseña|password/i }).fill(clave!);
    await page.getByRole('button', { name: /iniciar sesión/i }).click();
    await expect(page).toHaveURL(/\/panel/);
  });

  test('M08: abre Fichas de Pedido y exige adjunto al crear', async ({ page }) => {
    await page.goto('/documentos-y-firma/fichas-pedido');
    await page.getByRole('button', { name: /nueva ficha/i }).click();
    await page.getByLabel('Elaborar pedido y generar PDF').uncheck();
    await expect(page.getByText(/documento principal es obligatorio/i)).toBeVisible();
  });

  test('M09-M11: el detalle integra atención, soporte y baja', async ({ page }) => {
    await page.goto('/documentos-y-firma/fichas-pedido');
    const fixture = page.getByText(/E2E_TEST_EXP_001/).first();
    await expect(fixture).toBeVisible();
    await fixture.click();
    await expect(page.getByText(/Atención técnica/i)).toBeVisible();
    await expect(page.getByText(/Fichas de Soporte Técnico/i)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Fichas de Baja' })).toBeVisible();
  });

  test('elabora pedido, conserva campos al editar y descarga PDF', async ({ page }) => {
    const numero = `E2E_PLANTILLA_${Date.now()}`;
    await page.goto('/documentos-y-firma/fichas-pedido');
    await page.getByRole('button', { name: /nueva ficha/i }).click();
    await page.getByLabel('Elaborar pedido y generar PDF').check();
    await page.getByLabel(/^Número de documento/).fill(numero);
    await page.getByLabel(/^Número de expediente/).fill(numero);
    await page.getByLabel('Fecha de emisión').fill('2026-10-29');
    await page.getByLabel(/Dependencia solicitante/).click();
    await page.getByRole('option').first().click();
    for (const [label, value] of Object.entries({
      'Registro de documento': 'PRUEBA-001',
      'A: destinatario': 'Responsable ficticio de Informática',
      'Cargo del destinatario': 'Jefe de la Unidad de Estadística e Informática',
      'De: remitente': 'Trabajador ficticio de Seguros',
      'Cargo del remitente': 'Responsable de unidad',
      Asunto: 'Solicito revisión técnica de fotocopiadora',
      'Lugar de emisión': 'San Luis',
      'Solicitud / cuerpo del pedido':
        'Por medio del presente solicito la revisión técnica de la fotocopiadora y la emisión de un informe técnico sobre su estado actual.',
      'Equipos y códigos patrimoniales': 'Fotocopiadora de prueba\nCódigo patrimonial: FIC-0003',
      'Lema institucional (opcional)': 'Documento de demostración',
    }))
      await page
        .getByLabel(new RegExp('^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
        .fill(value);
    const creation = page.waitForResponse(
      (r) => r.url().endsWith('/api/v1/fichas-pedido') && r.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    const response = await creation;
    expect(response.ok(), await response.text()).toBeTruthy();
    const { fichaPedidoId } = await response.json();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByText(numero, { exact: true }).click();
    await page.getByRole('button', { name: /Editar ficha/ }).click();
    await expect(page.getByLabel(/^A: destinatario/)).toHaveValue(
      'Responsable ficticio de Informática',
    );
    await page.getByLabel(/^Asunto/).fill('Revisión técnica y diagnóstico de fotocopiadora');
    const update = page.waitForResponse(
      (r) =>
        r.url().endsWith(`/fichas-pedido/${fichaPedidoId}`) && r.request().method() === 'PATCH',
    );
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    const updated = await update;
    expect(updated.ok(), await updated.text()).toBeTruthy();
    const detail = await page.request.get(`/api/v1/fichas-pedido/${fichaPedidoId}`);
    expect((await detail.json()).contenidoPedido.asunto).toBe(
      'Revisión técnica y diagnóstico de fotocopiadora',
    );
    const pdf = await page.request.get(`/api/v1/fichas-pedido/${fichaPedidoId}/archivo`);
    expect(pdf.ok()).toBeTruthy();
    expect(pdf.headers()['content-type']).toContain('application/pdf');
    const bytes = await pdf.body();
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    await mkdir('../../output/pdf', { recursive: true });
    await writeFile('../../output/pdf/pedido-demostracion.pdf', bytes);
  });
});
