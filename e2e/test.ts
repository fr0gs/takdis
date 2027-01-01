import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';

import { test as base, expect, type Locator, type Page } from '@playwright/test';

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

type RatesService = { online: boolean };

/** 1 GBP = 1.2 EUR and 1 USD = 0.9 EUR, written the service's way round: what one euro is worth. */
const RATES = [
  { date: '2025-06-30', base: 'EUR', quote: 'GBP', rate: 1 / 1.2 },
  { date: '2025-06-30', base: 'EUR', quote: 'USD', rate: 1 / 0.9 },
];

/** Serves `dist` on a free port, so that worktrees can run their tests at the same time. */
export const test = base.extend<{ problems: string[]; rates: RatesService }, { site: string }>({
  // No test talks to the real rates service. It is offline until a test says otherwise.
  rates: [
    async ({ context }, provide) => {
      const service: RatesService = { online: false };
      await context.route('https://api.frankfurter.dev/**', (route) =>
        // An unusable answer rather than a failed request, which the browser would log as an error.
        route.fulfill({ json: service.online ? RATES : [] }),
      );
      await provide(service);
    },
    { auto: true },
  ],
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
type Tab = 'Overview' | 'Investments' | 'Insights' | 'Settings';

export async function openTab(page: Page, name: Tab) {
  await page.getByRole('tab', { name }).click();
}

/** The pie charts are in a menu on the Investments tab. */
export async function chooseChart(page: Page, name: 'By industry' | 'By platform') {
  await page.getByTestId('view-menu').click();
  await page.getByRole('radio', { name }).click();
}

export async function loadDemo(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Load demo data' }).click();
  await expect(page.getByText('These are invented investments.')).toBeVisible();
}

export async function refreshRates(page: Page) {
  await openTab(page, 'Settings');
  await page.getByRole('button', { name: 'Refresh rates' }).click();
}

/**
 * Swipes something to the left with a finger. A mouse drag won't do: on a link, the browser starts
 * to drag the link itself.
 */
export async function swipeLeft(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const y = box.y + box.height / 2;
  const finger = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) =>
    finger.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x === undefined ? [] : [{ x, y }],
    });
  await touch('touchStart', box.x + box.width - 20);
  for (let step = 1; step <= 10; step++) await touch('touchMove', box.x + box.width - 20 - step * 20);
  await touch('touchEnd');
  await finger.detach();
}

/** Chooses a file on the import screen. */
export async function chooseCsv(page: Page, path: string) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Choose a(nother| CSV) file/ }).click();
  await (await chooser).setFiles(path);
}
