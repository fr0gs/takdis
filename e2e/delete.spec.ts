import type { Page } from '@playwright/test';

import { expect, loadDemo, openTab, swipeLeft, test } from './test';

const row = (page: Page, company: string) =>
  page.getByTestId('company-row').filter({ hasText: company });
const rows = (page: Page) => page.getByTestId('company-row');
const question = (page: Page) => page.getByTestId('confirm-delete').getByRole('alert');
const confirm = (page: Page) => page.getByRole('button', { name: 'Yes, delete' }).click();

/** Swipes a row of the list to the left and presses the button that this shows. */
async function swipeAndDelete(page: Page, company: string) {
  await swipeLeft(page, row(page, company));
  await page.getByRole('button', { name: `Delete ${company}` }).click();
}

const deleteRound = (page: Page, date: string) =>
  page.getByRole('button', { name: `Delete the round of ${date}` }).click();

test.beforeEach(async ({ page }) => {
  await loadDemo(page);
  await openTab(page, 'Investments');
});

test('deletes a company by swiping it, after asking', async ({ page }) => {
  await swipeAndDelete(page, 'Lumi Kettle');
  await expect(question(page)).toContainText('Delete Lumi Kettle and its only round');
  // Swiping is not a tap, which would open the company.
  await expect(page).toHaveURL(/\/investments/);

  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(rows(page)).toHaveCount(11);
  await expect(row(page, 'Lumi Kettle')).toBeVisible();

  await swipeAndDelete(page, 'Lumi Kettle');
  await confirm(page);
  await expect(rows(page)).toHaveCount(10);
  await expect(row(page, 'Lumi Kettle')).toHaveCount(0);
  await expect(page.getByTestId('list-totals')).toContainText('10 companies');
});

test('deletes only the rounds that the filters show', async ({ page }) => {
  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByRole('checkbox', { name: 'Republic Europe' }).click();
  await page.getByRole('button', { name: /^Show / }).click();
  await expect(row(page, 'Bramblebot')).toContainText('1 of 3 rounds');

  await swipeAndDelete(page, 'Bramblebot Robotics');
  await expect(question(page)).toContainText('Delete the Bramblebot Robotics round of 20 May 2024 (£300.00)');
  await expect(question(page)).toContainText('The other 2 stay.');
  await confirm(page);
  await expect(row(page, 'Bramblebot')).toHaveCount(0);

  await page.getByRole('button', { name: 'Filters (1)' }).click();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByRole('button', { name: /^Show / }).click();
  await expect(row(page, 'Bramblebot')).toContainText('2 rounds');
  await expect(rows(page)).toHaveCount(11);
});

test('deletes a company that a search found', async ({ page }) => {
  await page.getByLabel('Search companies').fill('bramble');
  await swipeAndDelete(page, 'Bramblebot Robotics');
  await expect(question(page)).toContainText('Delete Bramblebot Robotics with all 3 rounds?');
  await confirm(page);
  await expect(page.getByText('No company matches your search and filters.')).toBeVisible();

  await page.getByRole('button', { name: 'Clear search and filters' }).click();
  await expect(rows(page)).toHaveCount(10);
});

test('deletes rounds from the company, and leaves it after the last one', async ({ page }) => {
  await row(page, 'Bramblebot').click();
  const rounds = page.getByTestId('round');
  await expect(rounds).toHaveCount(3);

  await deleteRound(page, '14 Feb 2020');
  await expect(question(page)).toContainText('The other 2 stay.');
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(rounds).toHaveCount(3);

  await deleteRound(page, '14 Feb 2020');
  await confirm(page);
  await expect(rounds).toHaveCount(2);
  await expect(page.getByTestId('confirm-delete')).toHaveCount(0);

  await deleteRound(page, '5 Sept 2022');
  await confirm(page);
  await expect(rounds).toHaveCount(1);

  await deleteRound(page, '20 May 2024');
  await expect(question(page)).toContainText('and its only round');
  await confirm(page);

  await expect(page).toHaveURL(/\/investments/);
  await expect(rows(page)).toHaveCount(10);
  await expect(row(page, 'Bramblebot')).toHaveCount(0);
});

