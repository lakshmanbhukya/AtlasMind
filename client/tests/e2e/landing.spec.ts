import { test, expect } from '@playwright/test';

test.describe('Landing page', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/auth/me', (route) => route.fulfill({
      status: 401,
      json: { success: false, error: { code: 'unauthenticated' } },
    }));
  });

  test('discovery follows URI edits and keeps a manually entered database', async ({ page }) => {
    const oldUri = 'mongodb://old.example';
    const newUri = 'mongodb://new.example';
    const oldStarted = Promise.withResolvers<void>();
    const releaseOld = Promise.withResolvers<void>();
    await page.route('**/api/connections/databases', async (route) => {
      const uri = route.request().postDataJSON().connectionString;
      if (uri === oldUri) {
        oldStarted.resolve();
        await releaseOld.promise;
      }
      const name = uri === oldUri ? 'old-db' : 'new-db';
      await route.fulfill({ json: { databases: [{ name, collectionCount: 1 }] } });
    });

    await page.goto('/');
    const connection = page.getByLabel('Connection string', { exact: true });
    const database = page.getByRole('combobox', { name: 'Database' });
    const picker = page.getByRole('button', { name: 'Show databases' });
    await connection.fill(oldUri);
    await picker.click();
    await oldStarted.promise;
    await connection.fill(newUri);
    await picker.click();
    const current = page.getByRole('option', { name: 'new-db', exact: false });
    await expect(current).toBeVisible();

    const oldResponse = page.waitForResponse((response) =>
      response.url().endsWith('/connections/databases') && response.request().postDataJSON().connectionString === oldUri
    );
    releaseOld.resolve();
    await oldResponse;
    await expect(current).toBeVisible();
    await expect(page.getByRole('option', { name: 'old-db', exact: false })).toHaveCount(0);
    await current.click();
    await expect(database).toHaveValue('new-db');

    await connection.fill('mongodb://third.example');
    await expect(database).toHaveValue('');
    await database.fill('manual-db');
    await connection.fill('mongodb://fourth.example');
    await expect(database).toHaveValue('manual-db');
  });

  test('loads and exposes the connection form', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('AtlasMind');
    // The landing page is a lazy chunk; allow a cold dev server time to serve it.
    await expect(page.locator('#connection-string')).toBeVisible({ timeout: 30_000 });
  });
});
