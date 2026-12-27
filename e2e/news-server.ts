import type { BrowserContext } from '@playwright/test';

import { createNewsApp, type NewsApp } from '../server/core/app';
import type { Search } from '../server/core/sources/source';

export const NEWS_ADDRESS = 'https://news-server.example';
export const NEWS_SECRET = 'an-invented-secret-for-the-tests-0123456789';

/** The real news server, with an invented source. The browser's requests to its address go to it. */
export async function startNewsServer(context: BrowserContext) {
  const source = { isDown: false, asked: [] as string[] };
  const clock = { now: Date.parse('2026-03-10T08:00:00Z') };
  let saved: string | null = null;

  const search: Search = {
    id: 'invented',
    source: 'Invented News',
    perDay: Infinity,
    async find({ name }) {
      source.asked.push(name);
      if (source.isDown) throw new Error('HTTP 503');
      const slug = name.toLowerCase().replaceAll(' ', '-');
      return [
        {
          title: `${name} raises €2 million to open in three more cities`,
          url: `https://paper.example/${slug}/round`,
          publisher: 'The Invented Paper',
          publishedAt: '2026-03-09T10:00:00.000Z',
          summary: `The round is led by existing investors. ${name} wants to hire twenty people this year, and expects to make a profit by the end of the next one.`,
        },
        {
          title: `Why the customers of ${name} keep coming back`,
          url: `https://magazine.example/${slug}`,
          publisher: 'Made-up Magazine',
          publishedAt: '2026-02-17T10:00:00.000Z',
          summary: '',
        },
      ];
    },
  };
  const app: NewsApp = await createNewsApp({
    secret: NEWS_SECRET,
    store: {
      read: async () => saved,
      write: async (text) => {
        saved = text;
      },
    },
    searches: [search],
    now: () => clock.now,
  });

  await context.route(`${NEWS_ADDRESS}/**`, async (route) => {
    const request = route.request();
    const response = await app.handle(
      new Request(request.url(), {
        method: request.method(),
        headers: await request.allHeaders(),
        body: request.postData(),
      }),
    );
    await route.fulfill({
      status: response.status,
      headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' },
      body: await response.text(),
    });
  });
  return { app, source, clock };
}
