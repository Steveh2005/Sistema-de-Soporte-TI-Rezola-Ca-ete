import { expect, test } from '@playwright/test';
const usuario = process.env.E2E_INVENTORY_USERNAME,
  clave = process.env.E2E_INVENTORY_PASSWORD;
test.skip(!usuario || !clave, 'Requiere credenciales E2E de Inventario.');
test('M03: consulta y abre el detalle de un Bien sintético', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel(/usuario/i).fill(usuario!);
  await page.getByRole('textbox', { name: /contraseña|password/i }).fill(clave!);
  await page.getByRole('button', { name: /iniciar sesión/i }).click();
  await expect(page).toHaveURL(/\/panel/);
  await page.goto('/inventario/bienes');
  const row = page.getByRole('row', { name: /E2E_TEST_INVENTARIO_BIEN/ });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: /ver detalle/i }).click();
  await expect(page).toHaveURL(/\/inventario\/bienes\/\d+/);
  await expect(page.getByText(/E2E_TEST_INVENTARIO_BIEN/).last()).toBeVisible();
});
