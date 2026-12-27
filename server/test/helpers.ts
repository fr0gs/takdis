import { createNewsApp, type NewsAppOptions } from '../core/app.ts';
import type { NewsFeed, SyncedCompany } from '../core/contract.ts';
import type { FoundArticle, Search } from '../core/sources/source.ts';
import type { TextStore } from '../core/state.ts';

/** All names and news are invented. */
export const SECRET = 'an-invented-secret-for-the-tests-0123456789';
export const HOUR = 60 * 60 * 1000;
export const START = Date.parse('2026-03-10T08:00:00Z');

export const company = (name: string, more: Partial<SyncedCompany> = {}): SyncedCompany => ({
  name,
  industry: '',
  website: '',
  campaignLinks: [],
  ...more,
});

export const story = (title: string, more: Partial<FoundArticle> = {}): FoundArticle => ({
  title,
  url: `https://news.example/${encodeURIComponent(title)}`,
  publisher: 'The Example',
  publishedAt: '2026-03-09T10:00:00.000Z',
  summary: '',
  ...more,
});

export function memoryStore(): TextStore & { text: string | null; writes: number } {
  return {
    text: null,
    writes: 0,
    async read() {
      return this.text;
    },
    async write(text) {
      this.text = text;
      this.writes += 1;
    },
  };
}

/** A source that finds one story about each company, and remembers what it was asked. */
export function fakeSearch(more: Partial<Search> = {}) {
  const asked: { name: string; days: number }[] = [];
  const search: Search = {
    id: 'fake',
    source: 'Fake News',
    perDay: Infinity,
    find: async ({ name }) => [story(`${name} opens an office`)],
    ...more,
  };
  const find = search.find;
  search.find = (about, days, now) => {
    asked.push({ name: about.name, days });
    return find(about, days, now);
  };
  return { search, asked, names: () => asked.map(({ name }) => name) };
}

/** The server with a clock that the test moves. */
export async function startApp(options: Partial<NewsAppOptions> = {}) {
  const store = memoryStore();
  const clock = { now: START };
  const lines: string[] = [];
  const app = await createNewsApp({
    secret: SECRET,
    store,
    searches: [],
    now: () => clock.now,
    log: (line) => lines.push(line),
    ...options,
  });
  const post = (body: unknown, secret = SECRET) =>
    app.handle(
      new Request('https://server.example/sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${secret}` },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      }),
    );
  const sync = async (...names: string[]) => {
    const response = await post({ companies: names.map((name) => company(name)) });
    if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as NewsFeed;
  };
  return { app, store, clock, lines, post, sync };
}

export const titles = (feed: NewsFeed) => feed.articles.map(({ title }) => title);
