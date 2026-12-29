import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import worker, { NewsServer } from '../cloudflare/main.ts';
import type { NewsFeed } from '../core/contract.ts';
import { company, SECRET, titles } from './helpers.ts';

/** Cloudflare with Tavily, both invented. `restart` forgets everything that isn't stored. */
function startCloudflare(t: TestContext) {
  const hosts: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    hosts.push(new URL(url).host);
    const [, name] = /"([^"]+)"/.exec(JSON.parse(String(init.body)).query)!;
    const article = {
      title: `${name} opens an office`,
      url: `https://news.example/${encodeURIComponent(name!)}`,
      content: '',
      published_date: new Date().toUTCString(),
    };
    return Response.json({ results: [article] });
  });
  const stored = new Map<string, string>();
  const storage = {
    get: async (key: string) => stored.get(key),
    put: async (key: string, value: string) => void stored.set(key, value),
  };
  const objects = new Map<string, NewsServer>();
  const env = {
    NEWS_SECRET: SECRET,
    TAVILY_API_KEY: 't-key',
    NEWS: {
      getByName(name: string) {
        if (!objects.has(name)) objects.set(name, new NewsServer({ storage }, env));
        return objects.get(name)!;
      },
    },
  };
  const post = async (names: string[], { path = '/sync', secret = SECRET } = {}) =>
    worker.fetch(
      new Request(`https://news.example.workers.dev${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${secret}` },
        body: JSON.stringify({ companies: names.map((name) => company(name)) }),
      }),
      env,
    );
  return {
    post,
    sync: async (...names: string[]) => (await (await post(names)).json()) as NewsFeed,
    timer: () => worker.scheduled({}, env),
    restart: () => objects.clear(),
    asked: () => hosts.length,
    hosts,
    objects,
    stored,
  };
}

test('answers on Cloudflare, and keeps its state there', async (t) => {
  const { post, sync, restart, asked, stored } = startCloudflare(t);
  const feed = await sync('Bramblebot');
  assert.deepEqual(titles(feed), ['Bramblebot opens an office']);
  assert.equal((await post(['Bramblebot'], { secret: 'wrong' })).status, 401);
  assert.doesNotMatch([...stored.values()].join(), /Bramblebot/, 'it is encrypted');

  restart();
  assert.deepEqual(await sync('Bramblebot'), feed);
  assert.equal(asked(), 1);
});

test('never asks Google, which refuses Cloudflare', async (t) => {
  const { sync, hosts } = startCloudflare(t);
  assert.deepEqual((await sync('Bramblebot')).failing, []);
  assert.deepEqual(hosts, ['api.tavily.com']);
});

test('a run stays below the 50 requests of the free plan, and the timer does the rest', async (t) => {
  const names = Array.from({ length: 30 }, (_, at) => `Bramblebot ${at + 1}`);
  const { sync, timer, asked } = startCloudflare(t);
  assert.deepEqual((await sync(...names)).waiting, names.slice(20));
  assert.equal(asked(), 20);

  await timer();
  assert.deepEqual((await sync(...names)).waiting, []);
  await timer();
  assert.equal(asked(), 30, 'every company is only searched once a day');
});

test('only the timer can start a search', async (t) => {
  const { post, objects } = startCloudflare(t);
  for (const path of ['/', '/daily', '/sync/daily', '/daily/sync']) {
    assert.equal((await post(['Bramblebot'], { path })).status, 404, path);
  }
  assert.equal(objects.size, 0, 'nothing got past the Worker');
});
