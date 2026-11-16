import { expect, test } from '@playwright/test';

test('carga el shell técnico', async ({ page }) => {
  const ready = await page.request.get('/health/ready');
  expect(ready.ok()).toBe(true);
  await page.goto('/estado-tecnico');
  await expect(page.getByRole('heading')).toContainText('Sistema de Gestión');
});
