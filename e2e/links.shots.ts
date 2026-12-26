import { expect, loadDemo, openTab, test } from './test';

// Pictures of the links: `npm run screenshots`. They only ever show invented data.
for (const scheme of ['light', 'dark'] as const) {
  test(`screenshots of the links in ${scheme}`, async ({ page }) => {
    const shot = async (name: string) => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500); // the screen transition
      await page.screenshot({ path: `screenshots/${name}-${scheme}.png` });
    };
    await page.emulateMedia({ colorScheme: scheme });
    await loadDemo(page);
    await openTab(page, 'Investments');
    await page.getByTestId('company-row').filter({ hasText: 'Casa Tejado Solar' }).click();
    await expect(page.getByRole('button', { name: 'Add website' })).toBeVisible();
    await shot('links-1-none');
    await page.getByRole('button', { name: 'Add website' }).click();
    await page.getByLabel('Company website', { exact: true }).fill('soon');
    await page.getByRole('button', { name: 'Save website' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await shot('links-2-website-form');
    await page.getByLabel('Company website', { exact: true }).fill('casa-tejado.example');
    await page.getByRole('button', { name: 'Save website' }).click();
    await page.getByRole('button', { name: 'Edit the round of 17 Mar 2023' }).click();
    const campaign = page.getByLabel('Campaign link', { exact: true });
    await campaign.fill('crowdcube.example/casa-tejado-solar');
    await campaign.scrollIntoViewIfNeeded();
    await shot('links-3-campaign-field');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('link', { name: /^Campaign page/ })).toBeVisible();
    await shot('links-4-company');
  });
}
