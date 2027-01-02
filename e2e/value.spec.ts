import { readFile, writeFile } from 'node:fs/promises';

import type { Page } from '@playwright/test';

import { chooseCsv, expect, fixture, loadDemo, openTab, test } from './test';

const ROUND = 'the round of 17 Mar 2023';
const history = (page: Page) => page.getByTestId('history');

async function openCompany(page: Page, company: string) {
  await openTab(page, 'Investments');
  await page.getByTestId('company-row').filter({ hasText: company }).click();
}
const openNewValue = (page: Page, round = ROUND) =>
  page.getByRole('button', { name: `New value for ${round}` }).click();

test('a new value keeps the one before, and a correction replaces it', async ({ page }) => {
  await loadDemo(page);
  await openCompany(page, 'Casa Tejado Solar');

  await openNewValue(page);
  await expect(history(page)).toHaveText('30 Sept 2025€1,536.00');
  await page.getByRole('button', { name: 'Add value' }).click();
  await expect(page.getByText('Enter the new value.')).toBeVisible();
  await page.getByLabel('New value (EUR)').fill('1800');
  await page.getByLabel('From', { exact: true }).fill('2025-09-01');
  await expect(page.getByText('There is already a value from 30 Sept 2025.')).toBeVisible();
  await page.getByLabel('From', { exact: true }).fill('2025-12-31');
  await page.getByRole('button', { name: 'Add value' }).click();
  await expect(page.getByTestId('round')).toContainText('€1,800.00 on 31 Dec 2025');

  await page.getByRole('button', { name: `Edit ${ROUND}` }).click();
  await page.getByLabel('Current value (EUR)').fill('1750');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByTestId('round')).toContainText('€1,750.00 on 31 Dec 2025');

  await openNewValue(page);
  await expect(history(page)).toHaveText('31 Dec 2025€1,750.0030 Sept 2025€1,536.00');
});

test('an exit is a new value too, and can’t be followed by another', async ({ page }) => {
  await loadDemo(page);
  await openCompany(page, 'Casa Tejado Solar');
  await openNewValue(page);
  await page.getByRole('radio', { name: 'Exited', exact: true }).click();
  await expect(page.getByLabel('New value (EUR)')).toHaveCount(0);
  await page.getByLabel('Money received in total (EUR)').fill('2000');
  await page.getByRole('button', { name: 'Add value' }).click();
  await expect(page.getByTestId('round')).toContainText('Received€2,000.00');
  await expect(page.getByRole('button', { name: `New value for ${ROUND}` })).toHaveCount(0);
});

test('an import says whether it adds a value or corrects one', async ({ page }, testInfo) => {
  await page.goto('/import');
  await chooseCsv(page, fixture('wefunder.csv'));
  await page.getByRole('button', { name: 'Import 3 investments' }).click();

  const newer = testInfo.outputPath('newer.csv');
  const text = await readFile(fixture('wefunder.csv'), 'utf8');
  await writeFile(newer, text.replace('100.00,350.00', '100.00,420.00'));
  await openTab(page, 'Settings');
  await page.getByRole('button', { name: 'Import a CSV file' }).last().click();
  await chooseCsv(page, newer);
  await expect(page.getByText('New value: the one before stays in the history')).toHaveCount(1);
  await page.getByRole('button', { name: 'Import 1 investment' }).click();

  await openCompany(page, 'Otter Test Observatory');
  await openNewValue(page, 'the round of 5 Nov 2023');
  await expect(history(page)).toContainText('US$420.00');
  await expect(history(page)).toContainText('US$350.00');
});
