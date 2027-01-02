import { expect, loadDemo, openTab, test } from './test';

// Pictures of adding a new value: `npm run screenshots`. They only ever show invented data.
for (const scheme of ['light', 'dark'] as const) {
  test(`screenshots of a new value in ${scheme}`, async ({ page }) => {
    const shot = async (name: string) => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500); // the screen transition
      await page.screenshot({ path: `screenshots/${name}-${scheme}.png` });
    };
    await page.emulateMedia({ colorScheme: scheme });
    await loadDemo(page);
    await openTab(page, 'Investments');
    await page.getByTestId('company-row').filter({ hasText: 'Casa Tejado Solar' }).click();
    await shot('value-1-company');
    const open = page.getByRole('button', { name: 'New value for the round of 17 Mar 2023' });
    await open.click();
    await page.getByLabel('New value (EUR)').fill('1800');
    await page.getByLabel('From', { exact: true }).fill('2025-12-31');
    await page.getByRole('button', { name: 'Add value' }).click();
    await expect(page.getByTestId('round')).toContainText('1,800');
    await open.click();
    await shot('value-2-form');
    await page.getByTestId('history').scrollIntoViewIfNeeded();
    await shot('value-3-history');
    await page.goBack();
    await page.getByRole('button', { name: 'Edit the round of 17 Mar 2023' }).click();
    await page
      .getByRole('heading', { name: 'Value', exact: true })
      .evaluate((element) => element.scrollIntoView({ block: 'start' }));
    await shot('value-4-edit');
  });
}
