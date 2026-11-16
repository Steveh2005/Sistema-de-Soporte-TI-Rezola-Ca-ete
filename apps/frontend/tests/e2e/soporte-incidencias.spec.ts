import { expect, test } from '@playwright/test';

const usuario = process.env.E2E_SUPPORT_USERNAME;
const clave = process.env.E2E_SUPPORT_PASSWORD;

test.skip(
  !usuario || !clave,
  'Requiere E2E_SUPPORT_USERNAME y E2E_SUPPORT_PASSWORD de la cuenta sintÃ©tica de Soporte.',
);

test('M04: consulta una Solicitud y abre el detalle de una Incidencia sintÃ©tica', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByLabel(/usuario/i).fill(usuario!);
  await page.getByRole('textbox', { name: /contrase|password/i }).fill(clave!);
  await page.getByRole('button', { name: /iniciar sesi/i }).click();
  await expect(page).toHaveURL(/\/panel/);

  await page.goto('/soporte/solicitudes');
  const solicitud = page.getByText('E2E_TEST_SOPORTE_SOLICITUD').first();
  await expect(solicitud).toBeVisible();
  await solicitud.click();
  await expect(page).toHaveURL(/\/soporte\/solicitudes\/\d+/);
  await expect(page.getByText('E2E_TEST_INC_001').first()).toBeVisible();

  await page.getByRole('button', { name: /ver detalle/i }).click();
  await expect(page).toHaveURL(/\/soporte\/incidencias\/\d+/);
  await expect(page.getByText('E2E_TEST_INC_001').first()).toBeVisible();
  await expect(page.getByText('E2E_TEST_INCIDENTE').first()).toBeVisible();
  await expect(page.getByText(/Historial de estados/i)).toBeVisible();
});
