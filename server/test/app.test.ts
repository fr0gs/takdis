import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { NewsFeed, SyncedCompany } from '../core/contract.ts';
import { company, fakeSearch, HOUR, memoryStore, SECRET, startApp, story, titles } from './helpers.ts';

test('the first sync searches right away', async () => {
  const { search, asked } = fakeSearch();
  const { sync } = await startApp({ searches: [search] });
  const feed = await sync('Bramblebot', 'Tidewell');
  assert.deepEqual(titles(feed), ['Bramblebot opens an office', 'Tidewell opens an office']);
  assert.deepEqual(feed.articles[0]!.companies, ['Bramblebot']);
  assert.equal(feed.updatedAt, '2026-03-10T08:00:00.000Z');
  assert.deepEqual(asked, [
    { name: 'Bramblebot', days: 180 },
    { name: 'Tidewell', days: 180 },
  ]);
});

test('later syncs answer with the saved news', async () => {
  const { search, asked } = fakeSearch();
  const { sync, store, clock } = await startApp({ searches: [search] });
  const first = await sync('Bramblebot');
  const { writes } = store;
  clock.now += 40 * HOUR;
  assert.deepEqual(await sync('Bramblebot'), first);
  assert.equal(asked.length, 1);
  assert.equal(store.writes, writes, 'an unchanged list is not written again');
});

test('the list of the app replaces the saved one', async () => {
  const { search, names } = fakeSearch();
  const { app, sync } = await startApp({ searches: [search] });
  await sync('Bramblebot', 'Tidewell');

  const feed = await sync('Tidewell', 'Pinefold');
  assert.deepEqual(titles(feed), ['Tidewell opens an office'], 'news of the deleted one is gone');
  assert.deepEqual(feed.waiting, ['Pinefold']);

  await app.runDaily();
  assert.deepEqual(names(), ['Bramblebot', 'Tidewell', 'Pinefold'], 'only the new one is due');
  const next = await sync('Tidewell', 'Pinefold');
  assert.deepEqual(next.waiting, []);
  assert.equal(next.articles.length, 2);
});

test('an empty list deletes everything', async () => {
  const { search } = fakeSearch();
  const { app, sync, clock } = await startApp({ searches: [search] });
  await sync('Bramblebot');
  assert.deepEqual(await sync(), { updatedAt: null, articles: [], waiting: [], failing: [] });
  clock.now += 48 * HOUR;
  await app.runDaily();
  assert.deepEqual(titles(await sync()), []);
});

test('a name spelled differently is the same company', async () => {
  const { search, asked } = fakeSearch();
  const { sync } = await startApp({ searches: [search] });
  await sync('Café  Órbita');
  const feed = await sync('cafe orbita');
  assert.deepEqual(feed.waiting, []);
  assert.deepEqual(feed.articles[0]!.companies, ['cafe orbita']);
  assert.equal(asked.length, 1);
});

test('another industry or website starts over for that company', async () => {
  const { search, asked } = fakeSearch({
    find: async ({ name, industry }) => [story(`${name} in the news about ${industry || 'anything'}`)],
  });
  const { app, post } = await startApp({ searches: [search] });
  const send = async (more: Partial<SyncedCompany>) => {
    const companies = [company('Bramblebot', more), company('Tidewell')];
    return (await (await post({ companies })).json()) as NewsFeed;
  };
  await send({});
  const feed = await send({ industry: 'Robotics' });
  assert.deepEqual(titles(feed), ['Tidewell in the news about anything']);
  assert.deepEqual(feed.waiting, ['Bramblebot']);

  await app.runDaily();
  assert.deepEqual(asked.slice(2), [{ name: 'Bramblebot', days: 180 }], 'only that one, as if it were new');
  const links = { industry: 'Robotics', campaignLinks: ['https://wefunder.com/bramblebot'] };
  const next = await send(links);
  assert.deepEqual(next.waiting, [], 'another round in it changes nothing');
  assert.ok(titles(next).includes('Bramblebot in the news about Robotics'));
  assert.deepEqual((await send({ ...links, website: 'https://bramblebot.example' })).waiting, ['Bramblebot']);
});

test('what was found with an industry that changed meanwhile is not saved', async () => {
  let finish = () => {};
  const gate = new Promise<void>((resolve) => (finish = resolve));
  const { search } = fakeSearch({
    find: async ({ name }) => {
      await gate;
      return [story(`${name} opens an office`)];
    },
  });
  const { post } = await startApp({ searches: [search] });
  const first = post({ companies: [company('Bramblebot')] });
  await new Promise((resolve) => setTimeout(resolve, 20));
  const second = post({ companies: [company('Bramblebot', { industry: 'Robotics' })] });
  await new Promise((resolve) => setTimeout(resolve, 20));
  finish();
  await first;
  const feed = (await (await second).json()) as NewsFeed;
  assert.deepEqual(titles(feed), []);
  assert.deepEqual(feed.waiting, ['Bramblebot']);
});

test('searches each company once a day, and keeps the older news', async () => {
  let day = 1;
  const { search, asked } = fakeSearch({
    find: async ({ name }) => [story(`${name} news of day ${day}`, { publishedAt: `2026-03-0${day}T10:00:00Z` })],
  });
  const { app, sync, clock } = await startApp({ searches: [search] });
  await sync('Bramblebot');
  clock.now += 20 * HOUR;
  await app.runDaily();
  assert.equal(asked.length, 1, 'not again on the same day');
  day = 2;
  clock.now += 4 * HOUR;
  await app.runDaily();
  assert.deepEqual(asked.at(-1), { name: 'Bramblebot', days: 7 });
  const feed = await sync('Bramblebot');
  assert.deepEqual(titles(feed), ['Bramblebot news of day 2', 'Bramblebot news of day 1']);
  assert.equal(feed.updatedAt, '2026-03-11T08:00:00.000Z');
});

test('syncs during a search share it, and are not lost', async () => {
  let finish = () => {};
  const gate = new Promise<void>((resolve) => (finish = resolve));
  const { search, names } = fakeSearch({
    find: async ({ name }) => {
      await gate;
      return [story(`${name} opens an office`)];
    },
  });
  const { sync } = await startApp({ searches: [search] });
  const first = sync('Bramblebot', 'Tidewell');
  await new Promise((resolve) => setTimeout(resolve, 20));
  const second = sync('Tidewell', 'Pinefold');
  await new Promise((resolve) => setTimeout(resolve, 20));
  finish();
  await first;
  const feed = await second;
  assert.deepEqual(names(), ['Bramblebot', 'Tidewell']);
  assert.deepEqual(titles(feed), ['Tidewell opens an office'], 'the deleted company stays deleted');
  assert.deepEqual(feed.waiting, ['Pinefold']);
});

test('a source that fails is named, and the others still count', async () => {
  let isDown = true;
  const good = fakeSearch({ id: 'good', source: 'Good' });
  const bad = fakeSearch({
    id: 'bad',
    source: 'Bad',
    find: async () => {
      if (isDown) throw new Error('HTTP 401');
      return [];
    },
  });
  const { app, sync, clock, lines } = await startApp({ searches: [good.search, bad.search] });
  const feed = await sync('Bramblebot');
  assert.equal(feed.articles.length, 1);
  assert.deepEqual(feed.failing, ['Bad']);
  assert.ok(lines.includes('Bad: HTTP 401 (1 of 2 searches)'));

  isDown = false;
  clock.now += 24 * HOUR;
  await app.runDaily();
  assert.deepEqual((await sync('Bramblebot')).failing, []);
});

test('a first search without any answer is tried again', async () => {
  let isDown = true;
  const { search } = fakeSearch({
    find: async ({ name }) => {
      if (isDown) throw new Error('no answer');
      return [story(`${name} opens an office`)];
    },
  });
  const { post, sync } = await startApp({ searches: [search] });
  assert.equal((await post({ companies: [company('Bramblebot')] })).status, 502);
  isDown = false;
  assert.equal((await sync('Bramblebot')).articles.length, 1);
});

test('a source with a daily limit takes turns', async () => {
  const { search, names } = fakeSearch({ perDay: 2 });
  const { app, sync, clock } = await startApp({ searches: [search] });
  assert.deepEqual((await sync('A1', 'B2', 'C3')).waiting, ['C3']);
  clock.now += HOUR;
  await app.runDaily();
  assert.deepEqual(names(), ['A1', 'B2'], 'nothing is left for today');
  clock.now += 23 * HOUR;
  await app.runDaily();
  assert.deepEqual(names(), ['A1', 'B2', 'C3', 'A1']);
});

test('a host with a limit per run gets there in several runs', async () => {
  const { search } = fakeSearch();
  const { app, sync } = await startApp({ searches: [search], searchesPerRun: 2 });
  assert.deepEqual((await sync('A1', 'B2', 'C3')).waiting, ['C3']);
  await app.runDaily();
  assert.deepEqual((await sync('A1', 'B2', 'C3')).waiting, []);
});

test('lets nobody in without the secret', async () => {
  const { search } = fakeSearch();
  const { app, post, store } = await startApp({ searches: [search] });
  const body = { companies: [company('Bramblebot')] };
  assert.equal((await post(body, `${SECRET}x`)).status, 401);
  assert.equal((await post(body, '')).status, 401);
  const url = 'https://server.example/sync';
  assert.equal((await app.handle(new Request(url, { method: 'POST' }))).status, 401);
  assert.equal((await app.handle(new Request(url))).status, 404);
  assert.equal(store.text, null);
});

test('a broken list changes nothing', async () => {
  const { search } = fakeSearch();
  const { post, sync } = await startApp({ searches: [search] });
  await sync('Bramblebot');
  const wrong = [
    'no json',
    {},
    { companies: 'Bramblebot' },
    { companies: [company('Tidewell'), { name: 'No other fields' }] },
    { companies: [company('  ')] },
    { companies: [company('x'.repeat(501))] },
  ];
  for (const body of wrong) assert.equal((await post(body)).status, 400);
  assert.equal((await sync('Bramblebot')).articles.length, 1);
});

test('what is saved and logged names no company', async () => {
  const { search } = fakeSearch();
  const { sync, store, lines } = await startApp({ searches: [search] });
  await sync('Bramblebot');
  assert.match(store.text!, /^v1\.[\w+/=]+\.[\w+/=]+$/);
  const readable = store.text!.split('.').slice(1).map((part) => atob(part)).join();
  assert.doesNotMatch(readable + lines.join(), /bramblebot/i);
});

test('starts over with a new secret', async () => {
  const store = memoryStore();
  const { search } = fakeSearch();
  const before = await startApp({ store, searches: [search] });
  await before.sync('Bramblebot');
  const secret = 'another-invented-secret-for-the-tests-987654';
  const after = await startApp({ store, searches: [search], secret });
  await after.app.runDaily();
  const response = await after.post({ companies: [company('Tidewell')] }, secret);
  assert.deepEqual(titles(await response.json()), ['Tidewell opens an office']);
});

test('refuses a short secret', async () => {
  await assert.rejects(startApp({ secret: 'secret' }), /at least 32 characters/);
});
