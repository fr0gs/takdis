import { readSyncRequest } from './companies.ts';
import type { NewsFeed, SyncedCompany } from './contract.ts';
import { dueSearches, runSearches, withResults } from './search.ts';
import type { Search } from './sources/source.ts';
import { createStateStore, toFeed, withCompanies, type State, type TextStore } from './state.ts';
import { createVault } from './vault.ts';

export interface NewsAppOptions {
  /** The shared secret: lets the app in, and encrypts the saved text. */
  secret: string;
  store: TextStore;
  searches: readonly Search[];
  /** For hosts that limit the requests of one run. The rest waits for the next run. */
  searchesPerRun?: number;
  now?: () => number;
  log?: (line: string) => void;
}

/**
 * The whole server without the host. A host gives it a place for one text, passes HTTP requests to
 * `handle`, and calls `runDaily` on a timer.
 */
export interface NewsApp {
  handle(request: Request): Promise<Response>;
  /** Searches for every company that wasn't searched in the last day. Can be called more often. */
  runDaily(): Promise<void>;
}

const answer = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function createNewsApp({
  secret,
  store,
  searches,
  searchesPerRun = Infinity,
  now = Date.now,
  log = () => {},
}: NewsAppOptions): Promise<NewsApp> {
  const vault = await createVault(secret);
  const saved = createStateStore(store, vault, log);
  const sources = searches.map(({ source }) => source);

  async function search(): Promise<State> {
    const state = await saved.read();
    const due = dueSearches(state.companies, searches, now()).slice(0, searchesPerRun);
    if (due.length === 0) return state;
    const results = await runSearches(due, now(), log);
    const nothingAnswered = results.every(({ found }) => found === null);
    // Nothing is saved, so that the next sync tries again instead of showing an empty feed.
    if (state.updatedAt === null && nothingAnswered) throw new Error('No news source answered.');
    log(`${results.length} searches done`);
    return saved.update((current) => withResults(current, results, now()));
  }

  // The timer and an impatient reader share one search, so that it doesn't cost twice.
  let running: Promise<State> | null = null;
  const searchOnce = () => {
    running ??= search().finally(() => {
      running = null;
    });
    return running;
  };

  async function sync(companies: readonly SyncedCompany[]): Promise<NewsFeed> {
    let state = await saved.update((current) => withCompanies(current, companies));
    if (state.updatedAt === null && state.companies.length > 0) state = await searchOnce();
    return toFeed(state, sources);
  }

  return {
    async handle(request) {
      // At the end, because some hosts put the name of the function in front.
      if (request.method !== 'POST' || !new URL(request.url).pathname.endsWith('/sync')) {
        return answer(404, { error: 'Not found.' });
      }
      const [, guess = ''] = /^Bearer (.+)$/.exec(request.headers.get('Authorization') ?? '') ?? [];
      if (!(await vault.isSecret(guess))) return answer(401, { error: 'Wrong secret.' });
      const body = readSyncRequest(await request.json().catch(() => null));
      if (!body) return answer(400, { error: 'Not a list of companies.' });
      try {
        return answer(200, await sync(body.companies));
      } catch (error) {
        log(`Sync failed: ${error instanceof Error ? error.message : String(error)}`);
        return answer(502, { error: 'The news could not be fetched.' });
      }
    },
    async runDaily() {
      await searchOnce();
    },
  };
}
