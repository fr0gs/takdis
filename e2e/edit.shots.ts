import { chooseCsv, expect, fixture, openTab, test } from './test';

// Pictures of changing a round by hand: `npm run screenshots`. They only ever show invented data.
for (const scheme of ['light', 'dark'] as const) {
  test(`screenshots of editing in ${scheme}`, async ({ page }) => {
    const shot = async (name: string) => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500); // the screen transition
      await page.screenshot({ path: `screenshots/${name}-${scheme}.png` });
    };
    const save = () => page.getByRole('button', { name: 'Save' }).click();
    const toPurchase = () =>
      page
        .getByRole('heading', { name: 'Purchase' })
        .evaluate((element) => element.scrollIntoView({ block: 'start' }));
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/import');
    await chooseCsv(page, fixture('crowdcube.csv'));
    await page.getByRole('button', { name: 'Import 2 investments' }).click();
    await page.getByTestId('company-row').filter({ hasText: 'PLATYPUS' }).click();
    await shot('edit-1-company');
    await page.getByRole('button', { name: 'Edit the round of 15 Jan 2025' }).click();
    await expect(page.getByLabel('Date', { exact: true })).toBeVisible();
    await shot('edit-2-form');
    await page.getByLabel('Date', { exact: true }).fill('2999-01-01');
    await page.getByLabel('Shares', { exact: true }).fill('-5');
    await save();
    await expect(page.getByRole('alert').first()).toBeVisible();
    await toPurchase();
    await shot('edit-3-errors');
    await page.getByLabel('Date', { exact: true }).fill('2025-01-03');
    await page.getByLabel('Shares', { exact: true }).fill('500');
    await page.getByLabel('Share price (EUR)').fill('0.3');
    await save();
    await expect(page.getByTestId('round')).toContainText('3 Jan 2025');
    await page.getByRole('button', { name: 'Edit the round of 3 Jan 2025' }).click();
    await expect(page.getByText('Set by hand')).toHaveCount(3);
    await toPurchase();
    await shot('edit-4-set-by-hand');
    const industry = page.getByLabel('New industry');
    const toDetails = () =>
      page
        .getByRole('heading', { name: 'Details' })
        .evaluate((element) => element.scrollIntoView({ block: 'start' }));
    await industry.fill('Real Estate');
    await page.getByRole('button', { name: 'Add' }).click();
    await page.getByRole('combobox', { name: 'Country' }).click();
    await shot('edit-6-countries');
    await page.getByLabel('Search countries').fill('united');
    await shot('edit-7-country-search');
    await page.getByRole('radio', { name: 'United Kingdom' }).click();
    await toDetails();
    await shot('edit-8-industry-and-country');
    await page.goBack();
    await page.goBack();
    await openTab(page, 'Settings');
    await page.getByRole('button', { name: 'Import a CSV file' }).click();
    await chooseCsv(page, fixture('crowdcube.csv'));
    await page.getByText('Keeps what you set by hand').scrollIntoViewIfNeeded();
    await shot('edit-5-import-again');
  });
}
