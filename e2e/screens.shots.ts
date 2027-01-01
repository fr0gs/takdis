import {
  chooseChart,
  chooseCsv,
  expect,
  fixture,
  loadDemo,
  openTab,
  refreshRates,
  test,
} from './test';

// Pictures for pull requests: `npm run screenshots`. They only ever show invented data.
for (const scheme of ['light', 'dark'] as const) {
  test(`screenshots in ${scheme}`, async ({ page, rates }) => {
    const shot = async (name: string) => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500); // the screen transition
      await page.screenshot({ path: `screenshots/${name}-${scheme}.png` });
    };
    await page.emulateMedia({ colorScheme: scheme });
    await loadDemo(page);
    await shot('overview-currencies');
    await openTab(page, 'Investments');
    await page.getByRole('combobox', { name: 'Sort by' }).selectOption('Value');
    await shot('investments-sort-without-rates');
    await page.getByRole('combobox', { name: 'Sort by' }).selectOption('Name');
    rates.online = true;
    await refreshRates(page);
    await expect(page.getByText('Rates updated.')).toBeVisible();
    await shot('settings');
    await openTab(page, 'Overview');
    await shot('overview');
    await page.getByRole('combobox', { name: 'Currency of the totals' }).selectOption('GBP');
    await shot('overview-in-gbp');
    await page.getByTestId('split-crowdcube').click();
    await expect(page.getByTestId('company-row')).toHaveCount(3);
    await shot('investments-of-a-platform');
    await page.getByRole('button', { name: 'Filters (1)' }).click();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await page.getByRole('button', { name: 'Show 11 companies' }).click();
    await openTab(page, 'Overview');
    await openTab(page, 'Investments');
    await shot('investments');
    const sortBy = page.getByRole('combobox', { name: 'Sort by' });
    await sortBy.selectOption('Value');
    await shot('investments-by-value');
    await sortBy.selectOption('Valuation age');
    await shot('investments-by-valuation-age');
    await sortBy.selectOption('Name');
    await page.getByTestId('view-menu').click();
    await shot('investments-chart-menu');
    await page.getByRole('radio', { name: 'By industry' }).click();
    await expect(page.getByTestId('donut')).toBeVisible();
    await shot('investments-by-industry');
    await chooseChart(page, 'By platform');
    await expect(page.getByTestId('donut')).toBeVisible();
    await shot('investments-by-platform');
    await page.getByTestId('view-list').click();
    await page.getByTestId('company-row').filter({ hasText: 'Bramblebot' }).click();
    await expect(page.getByTestId('round')).toHaveCount(3);
    await shot('company');
    await page.goBack();
    await page.getByRole('button', { name: 'Filters' }).click();
    await page.getByRole('checkbox', { name: 'Energy' }).click();
    await shot('filters');
    await page.goBack();
    await openTab(page, 'Settings');
    await page.getByRole('button', { name: 'Import a CSV file' }).click();
    await chooseCsv(page, fixture('investments.csv'));
    await expect(page.getByTestId('import-summary')).toBeVisible();
    await shot('import');
    await chooseCsv(page, fixture('crowdcube.csv'));
    await expect(page.getByText("Crowdcube's fee is not counted")).toBeVisible();
    await shot('import-crowdcube');
    await chooseCsv(page, fixture('wefunder.csv'));
    await expect(page.getByText('amounts are in US dollars')).toBeVisible();
    await shot('import-wefunder');
    await chooseCsv(page, fixture('republic-europe.csv'));
    await expect(page.getByText('The file has no investment dates')).toBeVisible();
    await shot('import-republic-europe');
    await page.getByRole('button', { name: 'Import 3 investments' }).click();
    // The Energy filter from above is still on, and hides them all.
    await page.getByRole('button', { name: 'Clear search and filters' }).click();
    await page.getByTestId('company-row').filter({ hasText: 'QUOKKA' }).click();
    await expect(page.getByTestId('round')).toContainText('Date not known');
    await shot('company-without-date');
  });
}
