import { expect, loadDemo, openTab, swipeLeft, test } from './test';

// Pictures of deleting investments: `npm run screenshots`. They only ever show invented data.
for (const scheme of ['light', 'dark'] as const) {
  test(`screenshots of deleting in ${scheme}`, async ({ page }) => {
    const shot = async (name: string) => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500); // the screen transition
      await page.screenshot({ path: `screenshots/${name}-${scheme}.png` });
    };
    const row = (company: string) => page.getByTestId('company-row').filter({ hasText: company });
    await page.emulateMedia({ colorScheme: scheme });
    await loadDemo(page);
    await openTab(page, 'Investments');
    await swipeLeft(page, row('Casa Tejado Solar'));
    await shot('delete-1-swiped');
    await page.getByRole('button', { name: 'Delete Casa Tejado Solar' }).click();
    await shot('delete-2-asking');
    await page.getByRole('button', { name: 'Keep it' }).click();

    await page.getByRole('button', { name: 'Filters' }).click();
    await page.getByRole('checkbox', { name: 'Republic Europe' }).click();
    await page.getByRole('button', { name: /^Show / }).click();
    await swipeLeft(page, row('Bramblebot'));
    await page.getByRole('button', { name: 'Delete Bramblebot Robotics' }).click();
    await shot('delete-3-asking-with-a-filter');
    await page.getByRole('button', { name: 'Keep it' }).click();

    await row('Bramblebot').click();
    await expect(page.getByTestId('round')).toHaveCount(3);
    await page.getByRole('button', { name: 'Delete the round of 20 May 2024' }).click();
    await page
      .getByTestId('confirm-delete')
      .evaluate((element) => element.scrollIntoView({ block: 'center' }));
    await shot('delete-4-asking-about-a-round');
  });
}
