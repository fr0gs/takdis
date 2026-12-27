import { groupByCompany } from '@/portfolio/companies';
import { demoInvestments } from '@/portfolio/demo-data';

import { syncNews } from './fetch';

const server = { url: 'https://news.example', secret: 'an-invented-secret' };
const companies = groupByCompany(demoInvestments());
const feed = { updatedAt: null, articles: [], waiting: [], failing: [] };

const mockFetch = jest.spyOn(globalThis, 'fetch');
const answer = (status: number, body: unknown) =>
  mockFetch.mockResolvedValue({
    ok: status === 200,
    status,
    json: async () => body,
  } as Response);

afterEach(() => jest.useRealTimers());
afterAll(() => mockFetch.mockRestore());

test('sends the list with the secret', async () => {
  answer(200, feed);
  await expect(syncNews(server, companies)).resolves.toEqual(feed);
  const [url, init] = mockFetch.mock.lastCall!;
  expect(url).toBe('https://news.example/sync');
  expect(init).toMatchObject({
    method: 'POST',
    headers: { Authorization: 'Bearer an-invented-secret' },
  });
  expect(JSON.parse(init!.body as string).companies).toHaveLength(companies.length);
});

test.each([
  [401, {}, 'does not accept the shared secret'],
  [502, {}, 'could not get the news (502)'],
  [200, { hello: 'world' }, 'does not answer like the news server'],
])('explains the answer %i %j', async (status, body, message) => {
  answer(status, body);
  await expect(syncNews(server, companies)).rejects.toThrow(message);
});

test('explains that the server can’t be reached', async () => {
  mockFetch.mockRejectedValue(new TypeError('Network request failed'));
  await expect(syncNews(server, companies)).rejects.toThrow('Could not reach the news server');
});

test('gives up after a while', async () => {
  jest.useFakeTimers();
  mockFetch.mockImplementation(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init!.signal!.addEventListener('abort', () => reject(new Error('Aborted')));
      }),
  );
  const result = expect(syncNews(server, companies)).rejects.toThrow('try again in a minute');
  await jest.advanceTimersByTimeAsync(90_000);
  await result;
});
