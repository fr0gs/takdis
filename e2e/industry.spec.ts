import { chooseChart, expect, loadDemo, openTab, test } from './test';

test('the menu switches between the list and the pie chart by industry', async ({ page, rates }) => {
  rates.online = true;
  await loadDemo(page);
  await openTab(page, 'Investments');
  const list = page.getByRole('tab', { name: 'List', exact: true });
  const industry = page.getByRole('tab', { name: 'By industry' });
  const rows = page.getByTestId('company-row');
  const split = page.getByTestId('industry-split-EUR');
  await expect(list).toHaveAttribute('aria-selected', 'true');
  await expect(rows).toHaveCount(11);

  await chooseChart(page, 'By industry');
  await expect(industry).toHaveAttribute('aria-selected', 'true');
  await expect(rows).toHaveCount(0);
  await expect(split.getByTestId('donut')).toContainText('€9,783.00');
  await expect(split.getByTestId('donut-slice')).toHaveCount(7);
  await expect(split.getByTestId('bar')).toHaveText([
    'Energy€3,624.0037% · 2 companies',
    'Robotics€2,934.0030% · 1 company',
    'Food & drink€900.009% · 1 company',
    'Fintech€810.008% · 1 company',
    'Health€675.007% · 1 company',
    'Education€560.006% · 1 company',
    'Consumer€280.003% · 1 company',
  ]);

  // The search and the filters are shared with the list.
  await page.getByLabel('Search companies').fill('tide');
  await expect(split.getByTestId('bar')).toHaveText(['Energy€2,088.00100% · 1 company']);
  await page.getByLabel('Search companies').fill('pinefold');
  await expect(split).toHaveText('Nothing is still held.');
  await page.getByLabel('Search companies').fill('nothing like this');
  await page.getByRole('button', { name: 'Clear search and filters' }).click();
  await expect(split.getByTestId('bar')).toHaveCount(7);

  // Another tab doesn't change the view, but a platform on the overview always opens the list.
  await openTab(page, 'Insights');
  await openTab(page, 'Investments');
  await expect(industry).toHaveAttribute('aria-selected', 'true');
  await openTab(page, 'Overview');
  await page.getByTestId('split-crowdcube').click();
  await expect(rows).toHaveCount(3);
  await expect(list).toHaveAttribute('aria-selected', 'true');
});

test('there is one pie chart per currency while there is no rate', async ({ page }) => {
  await loadDemo(page);
  await openTab(page, 'Investments');
  await chooseChart(page, 'By industry');
  await expect(page.getByTestId('donut')).toHaveCount(3);
  for (const [code, others] of [
    ['EUR', /£|\$/],
    ['GBP', /€|\$/],
    ['USD', /€|£/],
  ] as const) {
    const split = page.getByTestId(`industry-split-${code}`);
    await expect(split).toContainText(`Paid in ${code}`);
    await expect(split).not.toContainText(others);
  }
});
