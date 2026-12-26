import { readFile } from 'node:fs/promises';

import type { Locator, Page } from '@playwright/test';

import { chooseCsv, expect, fixture, loadDemo, openTab, test } from './test';

// No test goes to a real page.
test.beforeEach(async ({ context }) => {
  await context.route(/^https:\/\/[^/]+\.example(\/|$)/, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>Linked page</title>' }),
  );
});

async function openCompany(page: Page, name: string) {
  await openTab(page, 'Investments');
  await page.getByTestId('company-row').filter({ hasText: name }).click();
}

/** Taps a link, and checks which page the browser opens. */
async function expectToOpen(page: Page, link: Locator, url: string) {
  const popup = page.waitForEvent('popup');
  await link.click();
  const opened = await popup;
  await expect(opened).toHaveURL(url);
  await opened.close();
}

const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const addWebsite = (page: Page) => page.getByRole('button', { name: 'Add website' });
const changeWebsite = (page: Page) => page.getByRole('button', { name: 'Change the website' });
const website = (page: Page) => page.getByLabel('Company website', { exact: true });
const saveWebsite = (page: Page) => page.getByRole('button', { name: 'Save website' }).click();

test('adds the website of a company, for all its rounds', async ({ page }) => {
  await loadDemo(page);
  await openCompany(page, 'Bramblebot Robotics');
  await addWebsite(page).click();
  await website(page).fill('bramblebot.example');
  await saveWebsite(page);
  await expectToOpen(page, link(page, 'bramblebot.example'), 'https://bramblebot.example/');

  // Saved, not only on the screen.
  await page.goBack();
  await openCompany(page, 'Bramblebot Robotics');
  await expect(link(page, 'bramblebot.example')).toBeVisible();
  await page.goBack();

  await openTab(page, 'Settings');
  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save all investments' }).click();
  const lines = (await readFile(await (await started).path(), 'utf8')).split('\r\n');
  const cells = lines.flatMap((line) => line.split(','));
  expect(cells.filter((cell) => cell === 'https://bramblebot.example')).toHaveLength(3);
});

test('changes and removes a website, and saves only a web address', async ({ page }) => {
  await loadDemo(page);
  await openCompany(page, 'Casa Tejado Solar');
  await addWebsite(page).click();
  await website(page).fill('soon');
  await saveWebsite(page);
  await expect(page.getByRole('alert')).toContainText('"soon" is not a web address.');
  await page.getByRole('button', { name: 'Cancel' }).click();

  await addWebsite(page).click();
  await website(page).fill('tejado.example');
  await website(page).press('Enter');

  await changeWebsite(page).click();
  await expect(website(page)).toHaveValue('https://tejado.example');
  await website(page).fill('https://www.casa.example/about');
  await saveWebsite(page);
  await expectToOpen(page, link(page, 'casa.example'), 'https://www.casa.example/about');

  await changeWebsite(page).click();
  await website(page).fill('');
  await saveWebsite(page);
  await expect(addWebsite(page)).toBeVisible();
  await expect(link(page, 'casa.example')).toHaveCount(0);
});

test('adds the link to the campaign of one round', async ({ page }) => {
  await loadDemo(page);
  await openCompany(page, 'Bramblebot Robotics');
  await page.getByRole('button', { name: 'Edit the round of 14 Feb 2020' }).click();
  const field = page.getByLabel('Campaign link', { exact: true });
  const save = page.getByRole('button', { name: 'Save' });
  await field.fill('javascript:alert(1)');
  await save.click();
  await expect(page.getByRole('alert').filter({ hasText: 'is not a web address' })).toBeVisible();
  await field.fill('crowdcube.example/bramblebot');
  await save.click();

  const rounds = page.getByTestId('round');
  const campaign = 'Campaign page on crowdcube.example';
  await expect(rounds.nth(2)).toContainText(campaign);
  await expect(rounds.filter({ hasText: campaign })).toHaveCount(1);
  await expectToOpen(page, link(page, campaign), 'https://crowdcube.example/bramblebot');

  await page.getByRole('button', { name: 'Edit the round of 14 Feb 2020' }).click();
  await expect(field).toHaveValue('https://crowdcube.example/bramblebot');
  await expect(page.getByText('Set by hand')).toHaveCount(1);
});

test('keeps the links when the platform’s download is imported again', async ({ page }) => {
  await page.goto('/import');
  await chooseCsv(page, fixture('wefunder.csv'));
  await page.getByRole('button', { name: 'Import 3 investments' }).click();
  await openCompany(page, 'Accordion Test Orchard');
  await addWebsite(page).click();
  await website(page).fill('orchard.example');
  await saveWebsite(page);
  await page.getByRole('button', { name: 'Edit the round of 12 Mar 2024' }).click();
  await page.getByLabel('Campaign link', { exact: true }).fill('wefunder.example/orchard');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.goBack();

  await openTab(page, 'Settings');
  await page.getByRole('button', { name: 'Import a CSV file' }).last().click();
  await chooseCsv(page, fixture('wefunder.csv'));
  await expect(page.getByTestId('import-summary')).toHaveText(
    'New0Changed0Already imported3With errors0',
  );
  await page.goBack();
  await openCompany(page, 'Accordion Test Orchard');
  await expect(link(page, 'orchard.example')).toBeVisible();
  await expect(link(page, 'Campaign page on wefunder.example')).toBeVisible();
});
