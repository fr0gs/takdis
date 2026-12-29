import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mergeArticles } from '../core/search.ts';
import { readCurrents } from '../core/sources/currents.ts';
import { readFeed } from '../core/sources/google-news.ts';
import { createSearches } from '../core/sources/index.ts';
import { readTavily } from '../core/sources/tavily.ts';
import { company, START, story } from './helpers.ts';

const FEED = `<?xml version="1.0"?><rss version="2.0"><channel><title>Google News</title>
<item><title>Oddly &amp; Co: &#8220;it&#x2019;s time&#8221; - The Example</title>
<link>https://news.google.com/rss/articles/ABC?oc=5&amp;x=1</link>
<pubDate>Mon, 09 Mar 2026 05:05:15 GMT</pubDate>
<description>&lt;a href="https://news.google.com/"&gt;Oddly&lt;/a&gt;</description>
<source url="https://example.com">The Example</source></item>
<item><title><![CDATA[Without a date]]></title><link>https://example.com/1</link></item>
<item><title>Not a web page</title><link>javascript:alert(1)</link>
<pubDate>Mon, 09 Mar 2026 05:05:15 GMT</pubDate></item>
</channel></rss>`;

test('reads the feed of Google News', () => {
  assert.deepEqual(readFeed(FEED), [
    {
      title: 'Oddly & Co: “it’s time”',
      url: 'https://news.google.com/rss/articles/ABC?oc=5&x=1',
      publisher: 'The Example',
      publishedAt: '2026-03-09T05:05:15.000Z',
      summary: '',
    },
  ]);
  assert.deepEqual(readFeed('<rss version="2.0"><channel></channel></rss>'), []);
  assert.throws(() => readFeed('<html>Are you a robot?</html>'), /not a feed/);
});

test('reads the answer of Currents', () => {
  const news = [
    {
      title: 'Oddly opens',
      description: 'In\n  Lugo.',
      url: 'https://www.example.com/oddly',
      published: '2026-03-09 12:05:00 +0000',
    },
    { title: 'No link', published: '2026-03-09 12:05:00 +0000' },
    null,
  ];
  assert.deepEqual(readCurrents({ status: 'ok', news }), [
    {
      title: 'Oddly opens',
      url: 'https://www.example.com/oddly',
      publisher: 'example.com',
      publishedAt: '2026-03-09T12:05:00.000Z',
      summary: 'In Lugo.',
    },
  ]);
  assert.throws(() => readCurrents({ status: 'error' }), /unexpected answer/);
});

test('reads the answer of Tavily', () => {
  const results = [
    {
      title: 'Oddly opens',
      url: 'https://example.com/oddly',
      content: `Oddly ${'word '.repeat(100)}`,
      published_date: 'Mon, 09 Mar 2026 17:00:00 GMT',
    },
    { title: 'No date', url: 'https://example.com/2', content: '', published_date: null },
  ];
  const [found, ...others] = readTavily({ results });
  assert.equal(found!.publishedAt, '2026-03-09T17:00:00.000Z');
  assert.ok(found!.summary.length <= 281 && found!.summary.endsWith('word…'));
  assert.deepEqual(others, []);
  assert.throws(() => readTavily(null), /unexpected answer/);
});

test('asks each source in its own way, with the keys in the headers', async () => {
  const requests: { url: URL; init: RequestInit }[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    requests.push({ url: new URL(url), init });
    return url.includes('google') ? new Response(FEED) : Response.json({ news: [], results: [] });
  }) as unknown as typeof fetch;
  const searches = createSearches({ languages: 'en, es', currentsKey: 'c-key', tavilyKey: 't-key', fetcher });
  assert.deepEqual(
    searches.map(({ id }) => id),
    ['google:en', 'currents:en', 'google:es', 'currents:es', 'tavily'],
  );
  const oddly = company('Oddly Ltd', { industry: 'Food', website: 'https://oddly.example' });
  for (const search of searches) await search.find(oddly, 7, START);
  const [google, currents, googleEs, , tavily] = requests;

  assert.match(google!.url.searchParams.get('q')!, /^"Oddly" when:7d \("oddly.example" OR foodtech OR .*\) \(startup OR .*\)$/);
  assert.equal(google!.url.searchParams.get('ceid'), 'GB:en');
  assert.match(googleEs!.url.searchParams.get('q')!, /alimentación.*fundador/);
  assert.equal(currents!.url.searchParams.get('language'), 'en');
  assert.equal(new Headers(currents!.init.headers).get('Authorization'), 'Bearer c-key');
  assert.equal(new Headers(tavily!.init.headers).get('Authorization'), 'Bearer t-key');
  assert.match(currents!.url.searchParams.get('query')!, /^"Oddly" AND \(.*foodtech.*\)$/);
  const body = JSON.parse(String(tavily!.init.body));
  assert.match(body.query, /"Oddly" \(Food, oddly.example\)$/);
  assert.equal(body.start_date, '2026-03-03');
  assert.ok(requests.every(({ url }) => !url.href.includes('-key')));
});

test('leaves out the sources without a key, and refuses an unknown language', () => {
  assert.deepEqual(createSearches({}).map(({ id }) => id), ['google:en']);
  assert.throws(() => createSearches({ languages: 'xx' }), /"xx" is not a language/);
});

test('works without Google, but not without any source', () => {
  const searches = createSearches({ languages: 'en,es', google: false, currentsKey: 'c-key', tavilyKey: 't-key' });
  assert.deepEqual(searches.map(({ id }) => id), ['currents:en', 'currents:es', 'tavily']);
  assert.throws(() => createSearches({ google: false }), /no news source/);
});

test('a failing source never says what it was asked', async () => {
  const answers = [
    async () => new Response('', { status: 503 }),
    async (url: string) => {
      throw new Error(`could not open ${url}`);
    },
  ];
  for (const fetcher of answers) {
    const [google] = createSearches({ fetcher: fetcher as unknown as typeof fetch });
    await assert.rejects(google!.find(company('Oddly'), 7, START), (error: Error) => {
      assert.doesNotMatch(error.message, /Oddly/);
      return true;
    });
  }
});

test('shows the same article once', () => {
  const from = (name: string, article: ReturnType<typeof story>) => ({ ...article, companies: [name] });
  const merged = mergeArticles(
    [
      from('oddly', story('Oddly and Tidewell share an office in Lugo')),
      from('tidewell', story('Oddly and Tidewell share an office in Lugo | Another Paper', { url: 'https://other.example/1', summary: 'More.' })),
      from('oddly', story('Oddly grows', { publishedAt: '2026-03-10T07:00:00.000Z' })),
      from('oddly', story('Oddly was new', { publishedAt: '2025-10-01T07:00:00.000Z' })),
      from('oddly', story('Oddly is only an idea', { publishedAt: '2025-09-01T07:00:00.000Z' })),
      from('oddly', story('Oddly in the future', { publishedAt: '2027-01-01T07:00:00.000Z' })),
    ],
    START,
  );
  assert.deepEqual(
    merged.map(({ title, companies, summary }) => [title, companies, summary]),
    [
      ['Oddly grows', ['oddly'], ''],
      ['Oddly and Tidewell share an office in Lugo', ['oddly', 'tidewell'], 'More.'],
      ['Oddly was new', ['oddly'], ''],
    ],
  );
});
