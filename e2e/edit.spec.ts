import { readFile, writeFile } from 'node:fs/promises';

import type { Page } from '@playwright/test';

import { chooseCsv, expect, fixture, loadDemo, openTab, test } from './test';

/** Opens the form of one round, from the list of investments. */
async function editRound(page: Page, company: string, date: string) {
  await openTab(page, 'Investments');
  await page.getByTestId('company-row').filter({ hasText: company }).click();
  await page.getByRole('button', { name: `Edit the round of ${date}` }).click();
  await expect(page.getByRole('heading', { name: company })).toBeVisible();
}

const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });
const save = (page: Page) => page.getByRole('button', { name: 'Save' }).click();

/** Leaves the company screen, so that the tab bar is there again. */
const back = (page: Page) => page.goBack();

/** Imports from Settings. A page load would forget everything on the web. */
async function importFile(page: Page, path: string) {
  await openTab(page, 'Settings');
  // Without investments the other tabs offer the same button. Settings is the last tab.
  await page.getByRole('button', { name: 'Import a CSV file' }).last().click();
  await chooseCsv(page, path);
}

async function exportAll(page: Page) {
  await openTab(page, 'Settings');
  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save all investments' }).click();
  return (await started).path();
}

test('changes the date, shares and share price of a round', async ({ page }) => {
  await loadDemo(page);
  await editRound(page, 'Casa Tejado Solar', '17 Mar 2023');
  await expect(field(page, 'Date')).toHaveValue('2023-03-17');
  await expect(field(page, 'Shares')).toHaveValue('960');
  await field(page, 'Date').fill('02/03/2023');
  await field(page, 'Shares').fill('1000');
  await field(page, 'Share price (EUR)').fill('1,2');
  await save(page);

  const round = page.getByTestId('round');
  await expect(round).toContainText('2 Mar 2023');
  await expect(round).toContainText('Shares1,000');
  await expect(round).toContainText('Share price1.2 EUR');

  // Saved, not only on the screen it came from. The demo stays as it is otherwise.
  await back(page);
  await expect(page.getByTestId('company-row')).toHaveCount(11);
  await editRound(page, 'Casa Tejado Solar', '2 Mar 2023');
  await expect(field(page, 'Date')).toHaveValue('2023-03-02');
  await expect(page.getByText('Set by hand')).toHaveCount(3);
});

test('changes what the downloads leave blank', async ({ page }) => {
  await loadDemo(page);
  await editRound(page, 'Petal Diagnostics', '24 Jan 2023');
  await field(page, 'Current value (USD)').fill('900');
  await field(page, 'Valuation date').fill('2025-06-30');
  await field(page, 'Instrument').fill('SAFE');
  await field(page, 'Industry').fill('Biotech');
  await field(page, 'Country').fill('Spain');
  await page.getByRole('radio', { name: 'Partially exited' }).click();
  await field(page, 'Money received (USD)').fill('100');
  await save(page);

  const round = page.getByTestId('round');
  await expect(round).toContainText('InstrumentSAFE');
  await expect(round).toContainText('StatusPartially exited');
  await expect(round).toContainText('US$900.00 on 30 Jun 2025');
  await expect(round).toContainText('ReceivedUS$100.00');
  await expect(page.getByText('Biotech · Spain', { exact: true })).toBeVisible();
});

test('saves nothing while something is wrong', async ({ page }) => {
  await loadDemo(page);
  await editRound(page, 'Casa Tejado Solar', '17 Mar 2023');
  await field(page, 'Date').fill('2999-01-01');
  await field(page, 'Shares').fill('1,234');
  await field(page, 'Share price (EUR)').fill('-1');
  await expect(page.getByRole('alert')).toHaveCount(0); // not while typing
  await save(page);

  await expect(page.getByRole('alert').filter({ hasText: 'in the future' })).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: 'could mean 1234 or 1.234' })).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: 'is negative' })).toBeVisible();
  await expect(page.getByText('Not saved.')).toBeVisible();

  await back(page);
  await expect(page.getByTestId('round')).toContainText('17 Mar 2023');
  await expect(page.getByTestId('round')).toContainText('Shares960');
});

test('keeps the changes when the same Crowdcube download is imported again', async ({ page }) => {
  await page.goto('/import');
  await chooseCsv(page, fixture('crowdcube.csv'));
  await page.getByRole('button', { name: 'Import 2 investments' }).click();
  await editRound(page, 'PLATYPUS TEST FOUNDRY', '15 Jan 2025');
  await field(page, 'Date').fill('2025-01-03');
  await field(page, 'Shares').fill('500');
  await field(page, 'Share price (EUR)').fill('0.3');
  await save(page);
  await back(page);

  await importFile(page, fixture('crowdcube.csv'));
  await expect(page.getByTestId('import-summary')).toHaveText(
    'New0Changed0Already imported2With errors1',
  );
  await expect(page.getByTestId('planned-row').filter({ hasText: 'PLATYPUS' })).toContainText(
    'Keeps what you set by hand: date, shares, share price',
  );
  await expect(page.getByText('There is nothing new to import')).toBeVisible();
});

test('keeps a date filled in by hand when Republic Europe is imported again', async ({ page }) => {
  await page.goto('/import');
  await chooseCsv(page, fixture('republic-europe.csv'));
  await page.getByRole('button', { name: 'Import 3 investments' }).click();
  await editRound(page, 'QUOKKA TEST CANNERY', 'Date not known');
  await field(page, 'Date').fill('5/4/2023');
  await save(page);
  await expect(page.getByTestId('round')).toContainText('5 Apr 2023');
  await back(page);

  await importFile(page, fixture('republic-europe.csv'));
  await expect(page.getByTestId('import-summary')).toHaveText(
    'New0Changed0Already imported3With errors0',
  );
});

test('exports the changes, and brings them back after everything is deleted', async ({ page }) => {
  await page.goto('/import');
  await chooseCsv(page, fixture('wefunder.csv'));
  await page.getByRole('button', { name: 'Import 3 investments' }).click();
  await editRound(page, 'Accordion Test Orchard', '12 Mar 2024');
  await field(page, 'Date').fill('2024-03-01');
  await field(page, 'Shares').fill('150');
  await save(page);
  await back(page);

  const exported = await exportAll(page);
  expect(await readFile(exported, 'utf8')).toContain(
    'Wefunder,Accordion Test Orchard,,,2024-03-01,,USD,1500,150,,1500,,active,,2024-03-12,date shares',
  );

  await page.getByRole('button', { name: 'Delete all investments' }).click();
  await page.getByRole('button', { name: 'Yes, delete everything' }).click();
  await importFile(page, exported);
  await page.getByRole('button', { name: 'Import 3 investments' }).click();

  await importFile(page, fixture('wefunder.csv'));
  await expect(page.getByTestId('import-summary')).toHaveText(
    'New0Changed0Already imported3With errors0',
  );
});

test('finds a round whose company name has characters that mean something in a link', async ({
  page,
}, testInfo) => {
  const names = ['Test 100% Co', 'Test #2 & Sons?'];
  const file = testInfo.outputPath('names.csv');
  await writeFile(
    file,
    ['platform,company,date,currency,amount_invested', ...names.map((name) => `Wefunder,${name},2024-01-02,USD,100`)].join('\n'),
  );
  await page.goto('/import');
  await chooseCsv(page, file);
  await page.getByRole('button', { name: 'Import 2 investments' }).click();
  for (const name of names) {
    await editRound(page, name, '2 Jan 2024');
    await field(page, 'Shares').fill('10');
    await save(page);
    await expect(page.getByTestId('round')).toContainText('Shares10');
    await back(page);
  }
});

test('says so when the investment to change is not there', async ({ page }) => {
  await page.goto('/edit?id=nothing');
  await expect(page.getByText('This investment is not in your portfolio.')).toBeVisible();
});
