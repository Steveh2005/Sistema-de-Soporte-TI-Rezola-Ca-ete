import { expect, test } from '@playwright/test';

test('carga el shell técnico', async ({ page }) => {
  await page.goto('/estado-tecnico');
  await expect(page.getByRole('heading')).toContainText('Sistema de Gestión');
});
