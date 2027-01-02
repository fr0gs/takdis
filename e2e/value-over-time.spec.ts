import type { Page } from '@playwright/test';

import { expect, loadDemo, openTab, refreshRates, test } from './test';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'));
});

const overTime = (page: Page) => page.getByTestId('view-time').click();
const day = (page: Page) => page.getByTestId('chart-day');

test('shows the value of the portfolio over time, and of a day that is tapped', async ({
  page,
  rates,
}) => {
  rates.online = true;
  await loadDemo(page);
  await openTab(page, 'Insights');
  await overTime(page);
  await expect(page.getByTestId('multiples')).toHaveCount(0);
  await expect(page.getByTestId('insights-top')).toContainText(', for every day.');
  await expect(day(page)).toHaveText(
    '15 Jan 2026Value and received€11,619.00Invested€8,835.00Gain or loss+€2,784.00 (+31.5%)',
  );

  // The left edge is the first purchase, before any value.
  await page.getByTestId('step-chart-press').click({ position: { x: 1, y: 50 } });
  await expect(day(page)).toHaveText('25 Apr 2018Value and receivedNot known yetInvested€480.00');

  await page.getByRole('radio', { name: '1 year' }).click();
  await expect(day(page)).toContainText('15 Jan 2026');
  await page.getByRole('button', { name: 'Show as a list' }).click();
  await expect(page.getByTestId('chart-list')).toContainText('30 Sept 2025');
  await expect(page.getByTestId('chart-list')).toContainText('15 Jan 2025');
  await expect(page.getByTestId('chart-list')).not.toContainText('2018');

  await page.getByTestId('view-today').click();
  await expect(page.getByTestId('multiples')).toBeVisible();
});

test('has one chart per currency while there is no rate', async ({ page, rates }) => {
  await loadDemo(page);
  await openTab(page, 'Insights');
  await overTime(page);
  await expect(page.getByTestId('step-chart')).toHaveCount(3);
  await expect(page.getByTestId('value-over-time-GBP')).toContainText('Paid in GBP');
  await expect(page.getByTestId('value-over-time-GBP')).not.toContainText('€');
  rates.online = true;
  await refreshRates(page);
  await openTab(page, 'Insights');
  await expect(page.getByTestId('step-chart')).toHaveCount(1);
});

test('a company has its own chart, which follows a new value', async ({ page }) => {
  await loadDemo(page);
  await openTab(page, 'Investments');
  await page.getByTestId('company-row').filter({ hasText: 'Casa Tejado Solar' }).click();
  await expect(day(page)).toContainText('€1,536.00');
  const before = await page.getByTestId('worth-step').count();
  await page.getByRole('button', { name: 'New value for the round of 17 Mar 2023' }).click();
  await page.getByLabel('New value (EUR)').fill('1000');
  await page.getByLabel('From', { exact: true }).fill('2025-12-01');
  await page.getByRole('button', { name: 'Add value' }).click();
  await expect(day(page)).toContainText('€1,000.00');
  await expect(page.getByTestId('worth-step')).toHaveCount(before + 1);
});

test('a company without any value has no chart', async ({ page }) => {
  await loadDemo(page);
  await openTab(page, 'Investments');
  await page.getByTestId('company-row').filter({ hasText: 'Petal Diagnostics' }).click();
  await expect(page.getByTestId('round')).toBeVisible();
  await expect(page.getByTestId('step-chart')).toHaveCount(0);
});
