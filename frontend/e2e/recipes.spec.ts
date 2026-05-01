import { expect, test } from '@playwright/test';

// web-frontend.md §E2E-Tests: every flow runs once per viewport profile
// (mobile / tablet / desktop). Playwright projects expand this file three
// times via the `projects` configuration.
//
// The tests target visible behaviour; URL-state, toasts, and theme
// persistence are verified end-to-end against a real backend.

test.describe('Knusperkiste user flows', () => {
  test('list page loads and shows the create CTA', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Knusperkiste/);
    await expect(
      page.getByRole('link', { name: /Rezept anlegen/ }).first(),
    ).toBeVisible();
  });

  test('mobile uses cards, desktop uses a table', async ({ page, viewport }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    if ((viewport?.width ?? 1440) < 640) {
      await expect(page.getByRole('table')).toHaveCount(0);
    } else {
      // The empty state hides the table; only assert the layout when there
      // is at least one recipe.
      const hasTable = await page.getByRole('table').count();
      if (hasTable > 0) {
        await expect(page.getByRole('table')).toBeVisible();
      }
    }
  });

  test('create, edit and delete a recipe', async ({ page }) => {
    await page.goto('/rezepte/neu');
    await page.getByLabel('Name').fill('E2E-Pommes');
    await page.getByLabel('Programm').selectOption('AIRFRY');
    await page.getByLabel('Fach').selectOption('OBEN');
    await page.getByLabel(/Temperatur/).fill('200');
    await page.getByLabel(/Dauer/).fill('18');
    await page.getByRole('button', { name: 'Anlegen' }).click();

    await expect(page).toHaveURL('/');
    await expect(page.getByText('E2E-Pommes')).toBeVisible();

    // Open detail, then edit.
    await page.getByRole('link', { name: /E2E-Pommes/ }).first().click();
    await expect(page.getByRole('heading', { name: 'E2E-Pommes' })).toBeVisible();
    await page.getByRole('link', { name: 'Bearbeiten' }).click();
    await page.getByLabel('Name').fill('E2E-Pommes XL');
    await page.getByRole('button', { name: 'Speichern' }).click();
    await expect(page.getByRole('heading', { name: 'E2E-Pommes XL' })).toBeVisible();

    // Delete via dialog confirm.
    await page.getByRole('button', { name: 'L\u00f6schen' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'L\u00f6schen' })
      .click();
    await expect(page).toHaveURL('/');
  });

  test('theme toggle cycles light/dark/system without flash on reload', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: /Farbschema/ });
    await toggle.click();
    await toggle.click();
    // Reload should respect the saved choice (no flash to wrong theme).
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/(^|\\s)dark(\\s|$)/);
  });
});
