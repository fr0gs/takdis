import type { Page } from '@playwright/test';

import { NEWS_ADDRESS, NEWS_SECRET, startNewsServer } from './news-server';
import { chooseCsv, expect, fixture, loadDemo, openTab, test } from './test';

async function importWefunder(page: Page) {
  await page.goto('/import');
  await chooseCsv(page, fixture('wefunder.csv'));
  await page.getByRole('button', { name: 'Import 3 investments' }).click();
  await expect(page.getByTestId('company-row')).toHaveCount(3);
}

async function setUp(page: Page, { address = NEWS_ADDRESS, secret = NEWS_SECRET } = {}) {
  await openTab(page, 'Settings');
  await page.getByLabel('Server address', { exact: true }).fill(address);
  await page.getByLabel('Shared secret', { exact: true }).fill(secret);
  await page.getByRole('button', { name: 'Save news server' }).click();
}

async function openNews(page: Page) {
  await openTab(page, 'Investments');
  await page.getByTestId('open-news').click();
}

const articles = (page: Page) => page.getByTestId('article');

test('shows the news about the investments, and opens an article', async ({ page, context }) => {
  const { source } = await startNewsServer(context);
  await context.route('https://paper.example/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>Article</title>' }),
  );
  await importWefunder(page);
  await openNews(page);
  await expect(page.getByText('News comes from your own news server.')).toBeVisible();
  await page.getByRole('button', { name: 'Open Settings' }).click();
  await setUp(page);
  await expect(page.getByText('news-server.example')).toBeVisible();

  await openNews(page);
  await expect(articles(page)).toHaveCount(6);
  await expect(page.getByText(/^Last searched on 10 Mar/)).toBeVisible();
  const first = articles(page).filter({ hasText: 'Accordion Test Orchard raises' });
  await expect(first).toContainText('The Invented Paper · 9 Mar 2026');
  const popup = page.waitForEvent('popup');
  await first.getByRole('link').click();
  await expect(await popup).toHaveURL('https://paper.example/accordion-test-orchard/round');

  // The next time, the server has the news already.
  expect(source.asked).toHaveLength(3);
  await page.goBack();
  await openNews(page);
  await expect(articles(page)).toHaveCount(6);
  expect(source.asked).toHaveLength(3);
});

test('a company that is imported later comes with the next daily search', async ({ page, context }) => {
  const { app, source } = await startNewsServer(context);
  await importWefunder(page);
  await setUp(page);
  await openNews(page);
  await expect(articles(page)).toHaveCount(6);
  await page.goBack();

  await openTab(page, 'Settings');
  await page.getByRole('button', { name: 'Import a CSV file' }).click();
  await chooseCsv(page, fixture('investments.csv'));
  await page.getByRole('button', { name: /^Import \d investments?$/ }).click();
  await openNews(page);
  await expect(page.getByText(/^Not searched yet: Wobble Test Bikes, Zebra Test Kitchens\./)).toBeVisible();
  await expect(articles(page)).toHaveCount(6);
  await page.goBack();

  await app.runDaily();
  expect(source.asked).toHaveLength(5);
  await openNews(page);
  await expect(articles(page).filter({ hasText: 'Zebra Test Kitchens' })).toHaveCount(2);
  await expect(page.getByText('Not searched yet')).toHaveCount(0);
});

test('explains what is wrong, and tries again', async ({ page, context, problems }) => {
  const { source } = await startNewsServer(context);
  await importWefunder(page);
  await setUp(page, { address: 'http://news-server.example', secret: 'short' });
  await expect(page.getByText('The address has to start with https://.')).toBeVisible();
  await expect(page.getByText('The secret has at least 32 characters.')).toBeVisible();

  await setUp(page, { secret: `${NEWS_SECRET}-wrong` });
  await openNews(page);
  await expect(page.getByRole('alert')).toContainText('does not accept the shared secret');
  await page.goBack();

  await openTab(page, 'Settings');
  await page.getByRole('button', { name: 'Change news server' }).click();
  await setUp(page);
  source.isDown = true;
  await openNews(page);
  await expect(page.getByRole('alert')).toContainText('could not get the news (502)');
  source.isDown = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(articles(page)).toHaveCount(6);
  // The browser logs the two refused requests by itself.
  expect(problems.splice(0)).toHaveLength(2);
});

test('stopping the news deletes the companies from the server', async ({ page, context }) => {
  const { app, source, clock } = await startNewsServer(context);
  await importWefunder(page);
  await setUp(page);
  await openNews(page);
  await expect(articles(page)).toHaveCount(6);
  await page.goBack();
  await openTab(page, 'Settings');
  await page.getByRole('button', { name: 'Stop the news' }).click();
  await expect(page.getByText('News is off. The server deleted your companies.')).toBeVisible();
  await expect(page.getByLabel('Server address', { exact: true })).toHaveValue('');

  clock.now += 24 * 60 * 60 * 1000;
  await app.runDaily();
  expect(source.asked).toHaveLength(3);
});

test('never sends the demo companies', async ({ page, context }) => {
  const { source } = await startNewsServer(context);
  await loadDemo(page);
  await setUp(page);
  await openNews(page);
  await expect(page.getByText('These are invented companies')).toBeVisible();
  expect(source.asked).toHaveLength(0);
});
