import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';

import { test as base, expect, type Page } from '@playwright/test';

const DIST = join(__dirname, '..', 'dist');
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
};

/** Serves `dist` on a free port, so that worktrees can run their tests at the same time. */
export const test = base.extend<{ problems: string[] }, { site: string }>({
  site: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, provide) => {
      const server = createServer(async (request, response) => {
        const path = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname));
        const type = TYPES[extname(path)];
        try {
          const body = await readFile(join(DIST, type ? path : 'index.html'));
          response.writeHead(200, { 'Content-Type': type ?? TYPES['.html'] }).end(body);
        } catch {
          response.writeHead(404).end();
        }
      });
      await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
      await provide(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
    },
    { scope: 'worker' },
  ],
  baseURL: async ({ site }, provide) => provide(site),
  // Anything the page throws or logs as an error fails the test.
  problems: [
    async ({ page }, provide) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text());
      });
      await provide(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const fixture = (name: string) => join(__dirname, 'fixtures', name);

/** Screens stay mounted under the one on top, so look for a tab bar link by its role. */
export async function openTab(page: Page, name: 'Overview' | 'Investments' | 'Settings') {
  await page.getByRole('tab', { name }).click();
}

export async function loadDemo(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Load demo data' }).click();
  await expect(page.getByText('These are invented investments.')).toBeVisible();
}

export async function saveRates(page: Page, rates: { GBP: string; USD: string }) {
  await openTab(page, 'Settings');
  await page.getByLabel('GBP rate in EUR').fill(rates.GBP);
  await page.getByLabel('USD rate in EUR').fill(rates.USD);
  await page.getByRole('button', { name: 'Save rates' }).click();
}

/** Chooses a file on the import screen. */
export async function chooseCsv(page: Page, path: string) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Choose a(nother| CSV) file/ }).click();
  await (await chooser).setFiles(path);
}
