import { companyKey } from './companies.ts';
import type { NewsArticle, NewsFeed, SyncedCompany } from './contract.ts';
import type { Vault } from './vault.ts';

/** One text, wherever the host keeps it: a file, Cloudflare KV, Cloud Storage. */
export interface TextStore {
  /** Null when nothing was saved yet. */
  read(): Promise<string | null>;
  write(text: string): Promise<void>;
}

export interface SavedCompany extends SyncedCompany {
  /** When each search last looked for this company, in milliseconds since 1970. */
  searched: Record<string, number>;
}

/** Everything the server knows. Saved as one encrypted text. */
export interface State {
  companies: SavedCompany[];
  /** Newest first. `companies` has keys here, so that a name can be spelled differently later. */
  articles: NewsArticle[];
  /** When the last search ended, in milliseconds since 1970. */
  updatedAt: number | null;
  failing: string[];
}

const EMPTY: State = { companies: [], articles: [], updatedAt: null, failing: [] };

/** Whether a search for the one is also a search for the other. */
export const isDescribedAs = (company: SyncedCompany, other: SyncedCompany | undefined) =>
  company.industry === other?.industry && company.website === other.website;

/**
 * Makes the saved list the same as the app's. News about a company that is gone goes with it. So does
 * news that was found with another industry or website, which may be about something else with that
 * name. The next run then searches for the company as if it were new.
 */
export function withCompanies(state: State, companies: readonly SyncedCompany[]): State {
  const saved = new Map(state.companies.map((company) => [companyKey(company.name), company]));
  const next = new Map<string, SavedCompany>();
  for (const company of companies) {
    const key = companyKey(company.name);
    const before = saved.get(key);
    const searched = isDescribedAs(company, before) ? before!.searched : {};
    if (!next.has(key)) next.set(key, { ...company, searched });
  }
  if (next.size === 0) return EMPTY;
  const isKept = (key: string) => next.has(key) && isDescribedAs(next.get(key)!, saved.get(key));
  return {
    ...state,
    companies: [...next.values()],
    articles: state.articles.flatMap((article) => {
      const about = article.companies.filter(isKept);
      return about.length > 0 ? [{ ...article, companies: about }] : [];
    }),
  };
}

export function toFeed(state: State, sources: readonly string[]): NewsFeed {
  const names = new Map(state.companies.map(({ name }) => [companyKey(name), name]));
  return {
    updatedAt: state.updatedAt === null ? null : new Date(state.updatedAt).toISOString(),
    articles: state.articles.map((article) => ({
      ...article,
      companies: article.companies.flatMap((key) => names.get(key) ?? []),
    })),
    waiting: state.companies
      .filter(({ searched }) => Object.keys(searched).length === 0)
      .map(({ name }) => name),
    failing: state.failing.filter((source) => sources.includes(source)),
  };
}

/** The saved state. Changes wait for each other, so that a sync during a search isn't lost. */
export function createStateStore(store: TextStore, vault: Vault, log: (line: string) => void) {
  let last: Promise<unknown> = Promise.resolve();

  async function read(): Promise<State> {
    const text = await store.read();
    if (text === null) return EMPTY;
    const json = await vault.decrypt(text);
    if (json !== null) return JSON.parse(json) as State;
    // Only a copy of what the app has, plus news that can be found again. So a new secret simply
    // starts over, and the next sync fills it.
    log('The saved file was made with another secret. Starting without it.');
    return EMPTY;
  }

  return {
    read,
    update(change: (state: State) => State): Promise<State> {
      const result = last.then(async () => {
        const before = await read();
        const after = change(before);
        if (JSON.stringify(after) !== JSON.stringify(before)) {
          await store.write(await vault.encrypt(JSON.stringify(after)));
        }
        return after;
      });
      last = result.catch(() => {});
      return result;
    },
  };
}
