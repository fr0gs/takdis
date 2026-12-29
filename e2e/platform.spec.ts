import type { Page } from '@playwright/test';

import { chooseChart, expect, loadDemo, openTab, test } from './test';

const listTab = (page: Page) => page.getByRole('tab', { name: 'List', exact: true });
const rows = (page: Page) => page.getByTestId('company-row');

/** A press on the ring, clockwise from the top, a little inside its edge. */
async function pressDonut(page: Page, degrees: number, distance = 93) {
  const angle = (degrees * Math.PI) / 180;
  await page.getByTestId('donut-press').click({
    position: { x: 110 + distance * Math.sin(angle), y: 110 - distance * Math.cos(angle) },
  });
}

test.beforeEach(async ({ page, rates }) => {
  rates.online = true;
  await loadDemo(page);
  await openTab(page, 'Investments');
});

test('one button of the menu offers both pie charts and names the one chosen last', async ({
  page,
}) => {
  const button = page.getByTestId('view-menu');
  await expect(button).toHaveText(/^By industry/);
  await button.click();
  await expect(page.getByRole('radio')).toHaveText(['By industry', 'By platform']);
  await page.getByRole('radio', { name: 'By platform' }).click();
  await expect(page.getByRole('radio')).toHaveCount(0);
  await expect(button).toHaveText(/^By platform/);
  await expect(button).toHaveAttribute('aria-selected', 'true');

  await listTab(page).click();
  await expect(rows(page)).toHaveCount(11);
  await expect(button).toHaveText(/^By platform/);
  await expect(button).toHaveAttribute('aria-selected', 'false');

  await chooseChart(page, 'By industry');
  await expect(page.getByTestId('industry-split-EUR')).toBeVisible();
  await expect(button).toHaveText(/^By industry/);
});

test('the pie chart by platform lists a platform from its row', async ({ page }) => {
  await chooseChart(page, 'By platform');
  const split = page.getByTestId('platform-split-EUR');
  await expect(split.getByTestId('donut')).toContainText('€9,783.00');
  await expect(split.getByTestId('donut-slice')).toHaveCount(3);
  // A company with nothing still held counts, because the list has it too.
  await expect(split.getByRole('button')).toContainText([
    'Crowdcube€4,110.00',
    'Republic Europe€3,288.00',
    'Wefunder€2,385.00',
  ]);
  await expect(split.getByRole('button')).toContainText([
    '42% · 3 companies',
    '34% · 5 companies',
    '24% · 4 companies',
  ]);

  await split.getByRole('button', { name: /Republic Europe/ }).click();
  await expect(listTab(page)).toHaveAttribute('aria-selected', 'true');
  await expect(rows(page)).toHaveCount(5);
  await expect(page.getByTestId('list-totals')).toContainText('€3,288.00 now');
  await expect(page.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
});

test('a slice of the pie chart lists its platform', async ({ page }) => {
  await chooseChart(page, 'By platform');
  // Neither the hole nor the corner outside the ring is a slice.
  await pressDonut(page, 0, 20);
  await pressDonut(page, 45, 140);
  await expect(page.getByTestId('platform-split-EUR')).toBeVisible();

  // Clockwise from the top: Crowdcube to 151°, Republic Europe to 272°, then Wefunder.
  await pressDonut(page, 315);
  await expect(rows(page)).toHaveCount(4);
  await expect(page.getByTestId('list-totals')).toContainText('€2,385.00 now');
});

test('the search stays, so the list has what the row counted', async ({ page }) => {
  await page.getByLabel('Search companies').fill('bramble');
  await chooseChart(page, 'By platform');
  const split = page.getByTestId('platform-split-EUR');
  await expect(split.getByRole('button')).toContainText([
    'Crowdcube€2,574.00',
    'Republic Europe€360.00',
  ]);
  await split.getByRole('button', { name: /Republic Europe/ }).click();
  await expect(page.getByLabel('Search companies')).toHaveValue('bramble');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('1 of 3 rounds');
});

test('there is one pie chart by platform per currency while there is no rate', async ({
  page,
  rates,
}) => {
  rates.online = false;
  await loadDemo(page);
  await openTab(page, 'Investments');
  await chooseChart(page, 'By platform');
  await expect(page.getByTestId('donut')).toHaveCount(3);
  await expect(page.getByTestId('platform-split-GBP').getByRole('button')).toContainText([
    'Crowdcube£2,145.00',
    'Republic Europe£300.00',
  ]);
  await expect(page.getByTestId('platform-split-USD').getByRole('button')).toContainText([
    'WefunderUS$2,650.00',
  ]);
});
