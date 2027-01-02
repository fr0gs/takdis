import { expect, loadDemo, openTab, test } from './test';

// Pictures of the charts over time: `npm run screenshots`. They only ever show invented data.
for (const scheme of ['light', 'dark'] as const) {
  test(`screenshots of the value over time in ${scheme}`, async ({ page, rates }) => {
    await page.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'));
    const shot = async (name: string) => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500); // the screen transition
      await page.screenshot({ path: `screenshots/${name}-${scheme}.png` });
    };
    await page.emulateMedia({ colorScheme: scheme });
    rates.online = true;
    await loadDemo(page);
    await openTab(page, 'Insights');
    await page.getByTestId('view-time').click();
    await shot('time-1-portfolio');
    await page.getByTestId('step-chart-press').click({ position: { x: 150, y: 50 } });
    await page.getByRole('button', { name: 'Show as a list' }).click();
    await page.getByTestId('step-chart').evaluate((element) => element.scrollIntoView());
    await shot('time-2-list');
    await openTab(page, 'Investments');
    await page.getByTestId('company-row').filter({ hasText: 'Casa Tejado Solar' }).click();
    for (const [value, date] of [
      ['1450', '2025-11-15'],
      ['1720', '2025-12-31'],
    ] as const) {
      await page.getByRole('button', { name: 'New value for the round of 17 Mar 2023' }).click();
      await page.getByLabel('New value (EUR)').fill(value);
      await page.getByLabel('From', { exact: true }).fill(date);
      await page.getByRole('button', { name: 'Add value' }).click();
      await expect(page.getByTestId('chart-day').last()).toBeVisible();
    }
    await page.getByRole('heading', { name: 'Value over time' }).last().evaluate((element) => element.scrollIntoView());
    await shot('time-3-company');
    await page.getByRole('radio', { name: '3 months' }).last().click();
    await shot('time-4-company-3-months');
  });
}
