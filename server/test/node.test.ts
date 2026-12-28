import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { createFileStore } from '../node/file-store.ts';
import { createHttpServer } from '../node/http.ts';
import { company, fakeSearch, SECRET, startApp, titles } from './helpers.ts';

test('serves the app over HTTP and keeps its state in a file', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'news-server-'));
  t.after(() => rm(folder, { recursive: true }));
  const path = join(folder, 'data', 'news.txt');
  const { search, asked } = fakeSearch();

  const serve = async () => {
    const { app } = await startApp({ store: createFileStore(path), searches: [search] });
    const server = createHttpServer(app);
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    t.after(() => server.close());
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    return (body: string, secret = SECRET) =>
      fetch(`${url}/sync`, { method: 'POST', body, headers: { Authorization: `Bearer ${secret}` } });
  };

  const body = JSON.stringify({ companies: [company('Bramblebot')] });
  const post = await serve();
  const response = await post(body);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('Content-Type')!, /application\/json/);
  assert.deepEqual(titles(await response.json()), ['Bramblebot opens an office']);
  assert.equal((await post(body, 'wrong')).status, 401);
  assert.equal((await post('x'.repeat(2 * 1024 * 1024))).status, 413);
  assert.deepEqual(await readdir(join(folder, 'data')), ['news.txt']);

  // As after a restart.
  const again = await serve();
  assert.equal((await again(body)).status, 200);
  assert.equal(asked.length, 1);
});
