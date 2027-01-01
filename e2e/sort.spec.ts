import type { Page } from '@playwright/test';

import { chooseChart, expect, loadDemo, openTab, test } from './test';

const rows = (page: Page) => page.getByTestId('company-row');
const sortBy = (page: Page) => page.getByRole('combobox', { name: 'Sort by' });

/** The companies of the list from the top, by the first word of their name. */
async function expectOrder(page: Page, names: string) {
  await expect(rows(page)).toContainText(names.split(' '));
}

const BY_NAME =
  'Bramblebot Casa Dotty Harbor Lumi Nimbus Petal Pinefold Quillmark Skyloft Tidewell';

test('sorts the list by value, gain, date and valuation age', async ({ page, rates }) => {
  rates.online = true;
  await loadDemo(page);
  await openTab(page, 'Investments');
  await expect(sortBy(page)).toHaveValue('name');
  await expect(sortBy(page).getByRole('option')).toHaveText([
    'Name',
    'Value',
    'Gain',
    'Date',
    'Valuation age',
  ]);
  await expectOrder(page, BY_NAME);

  await sortBy(page).selectOption('Value');
  await expectOrder(
    page,
    'Bramblebot Tidewell Casa Harbor Nimbus Petal Quillmark Lumi Dotty Pinefold Skyloft',
  );

  await sortBy(page).selectOption('Gain');
  await expectOrder(
    page,
    'Bramblebot Pinefold Tidewell Nimbus Casa Quillmark Harbor Petal Lumi Dotty Skyloft',
  );

  await sortBy(page).selectOption('Date');
  await expectOrder(
    page,
    'Bramblebot Tidewell Casa Petal Nimbus Lumi Quillmark Harbor Skyloft Dotty Pinefold',
  );
  await expect(rows(page).first()).toContainText('Last invested 20 May 2024');

  await sortBy(page).selectOption('Valuation age');
  await expectOrder(
    page,
    'Harbor Lumi Nimbus Quillmark Tidewell Bramblebot Casa Petal Dotty Pinefold Skyloft',
  );
  await expect(rows(page).first()).toContainText('Valued 1 Aug 2024');
  await expect(rows(page).nth(7)).toContainText('No current value');
  await expect(rows(page).nth(8)).toContainText('Nothing still held');

  await sortBy(page).selectOption('Name');
  await expectOrder(page, BY_NAME);
  await expect(rows(page).first()).not.toContainText('Valued');
});

test('the order stays with another search, view or tab, and counts the rounds shown', async ({
  page,
  rates,
}) => {
  rates.online = true;
  await loadDemo(page);
  await openTab(page, 'Investments');
  await sortBy(page).selectOption('Value');

  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByRole('checkbox', { name: 'Republic Europe' }).click();
  await page.getByRole('button', { name: 'Show 5 companies' }).click();
  // Bramblebot has only its smallest round here.
  await expectOrder(page, 'Tidewell Quillmark Bramblebot Lumi Pinefold');

  // The pie charts have nothing to sort.
  await chooseChart(page, 'By industry');
  await expect(page.getByTestId('donut')).toBeVisible();
  await expect(sortBy(page)).toHaveCount(0);

  await openTab(page, 'Overview');
  await openTab(page, 'Investments');
  await page.getByTestId('view-list').click();
  await expect(sortBy(page)).toHaveValue('value');
  await expectOrder(page, 'Tidewell Quillmark Bramblebot Lumi Pinefold');
});

test('money in several currencies is not compared without a rate', async ({ page }) => {
  await loadDemo(page);
  await openTab(page, 'Investments');
  const notice = page.getByText('comparing amounts needs a rate for GBP and USD');

  for (const order of ['Value', 'Gain']) {
    await sortBy(page).selectOption(order);
    await expect(notice).toBeVisible();
    await expectOrder(page, BY_NAME);
  }

  // Dates don't need a rate.
  await sortBy(page).selectOption('Date');
  await expect(notice).toHaveCount(0);
  await expect(rows(page).first()).toContainText('Bramblebot');

  // One currency can be compared with itself.
  await sortBy(page).selectOption('Value');
  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByRole('checkbox', { name: 'Wefunder' }).click();
  await page.getByRole('button', { name: 'Show 4 companies' }).click();
  await expect(notice).toHaveCount(0);
  await expectOrder(page, 'Harbor Nimbus Petal Skyloft');
});
