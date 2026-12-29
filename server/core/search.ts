import { companyKey } from './companies.ts';
import type { NewsArticle } from './contract.ts';
import { mentions } from './relevance.ts';
import type { FoundArticle, Search } from './sources/source.ts';
import { isDescribedAs, type SavedCompany, type State } from './state.ts';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** A little under a day, so that a daily timer that is a few minutes early still counts. */
const SEARCH_AGAIN_AFTER = 23 * HOUR;
/** The first search for a company looks further back. Later ones overlap, in case a day failed. */
const FIRST_DAYS = 180;
const LATER_DAYS = 7;
const KEEP_FOR = 180 * DAY;
/** Per search, so that one famous company doesn't fill the feed. */
const MAX_FOUND = 10;
const MAX_ARTICLES = 300;
const AT_THE_SAME_TIME = 5;

export interface DueSearch {
  company: SavedCompany;
  search: Search;
}

export interface SearchResult extends DueSearch {
  /** Null when the source failed. */
  found: FoundArticle[] | null;
}

/**
 * What to ask now: everything that wasn't asked in the last day, oldest first. A source that allows
 * less than that gets the companies it has left waiting longest, so they take turns.
 */
export function dueSearches(
  companies: readonly SavedCompany[],
  searches: readonly Search[],
  now: number,
): DueSearch[] {
  const isRecent = (time: number | undefined) => time !== undefined && now - time < SEARCH_AGAIN_AFTER;
  const left = new Map<string, number>();
  for (const { id, source, perDay } of searches) {
    const used = companies.filter(({ searched }) => isRecent(searched[id])).length;
    left.set(source, (left.get(source) ?? perDay) - used);
  }
  return companies
    .flatMap((company) => searches.map((search) => ({ company, search })))
    .filter(({ company, search }) => !isRecent(company.searched[search.id]))
    .sort((a, b) => (a.company.searched[a.search.id] ?? 0) - (b.company.searched[b.search.id] ?? 0))
    .filter(({ search: { source } }) => {
      const remaining = left.get(source)!;
      left.set(source, remaining - 1);
      return remaining > 0;
    });
}

/** Asks the sources, a few at a time. A source that fails doesn't stop the others. */
export async function runSearches(
  due: readonly DueSearch[],
  now: number,
  log: (line: string) => void,
): Promise<SearchResult[]> {
  const results: SearchResult[] = [];
  const failures = new Map<string, number>();
  const queue = [...due];
  const work = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { company, search } = next;
      try {
        const days = company.searched[search.id] === undefined ? FIRST_DAYS : LATER_DAYS;
        const all = await search.find(company, days, now);
        const about = all.filter(({ title, summary }) =>
          mentions(company.name, `${title}\n${summary}`),
        );
        results.push({ ...next, found: about.slice(0, MAX_FOUND) });
      } catch (error) {
        const reason = `${search.source}: ${error instanceof Error ? error.message : String(error)}`;
        failures.set(reason, (failures.get(reason) ?? 0) + 1);
        results.push({ ...next, found: null });
      }
    }
  };
  await Promise.all(Array.from({ length: AT_THE_SAME_TIME }, work));
  for (const [reason, count] of failures) log(`${reason} (${count} of ${due.length} searches)`);
  return results;
}

/** Sources write the same headline with or without ` - The Publisher`. */
function headlineKey(title: string): string {
  const withoutPublisher = title.replace(/\s+[-–—|]\s+[^-–—|]+$/, '');
  const headline = withoutPublisher.split(/\s+/).length >= 4 ? withoutPublisher : title;
  return companyKey(headline.replace(/[^\p{L}\p{N}]+/gu, ' '));
}

/** One feed: the same article once, newest first, without what is too old. */
export function mergeArticles(articles: readonly NewsArticle[], now: number): NewsArticle[] {
  const merged: NewsArticle[] = [];
  const known = new Map<string, NewsArticle>();
  for (const article of articles) {
    const time = Date.parse(article.publishedAt);
    if (now - time > KEEP_FOR || time > now + DAY) continue;
    const headline = headlineKey(article.title);
    const same = known.get(article.url) ?? known.get(headline);
    if (same) {
      same.companies = [...new Set([...same.companies, ...article.companies])];
      same.summary ||= article.summary;
      continue;
    }
    const copy = { ...article };
    merged.push(copy);
    known.set(article.url, copy).set(headline, copy);
  }
  return merged.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, MAX_ARTICLES);
}

/** Adds what was found. The list may have changed during the search, and the state is the newer. */
export function withResults(state: State, results: readonly SearchResult[], now: number): State {
  const saved = new Map(state.companies.map((company) => [companyKey(company.name), company]));
  const current = results.filter(({ company }) =>
    isDescribedAs(company, saved.get(companyKey(company.name))),
  );
  const found = current.flatMap(({ company, found }) =>
    (found ?? []).map((item) => ({ ...item, companies: [companyKey(company.name)] })),
  );
  const asked = new Set(results.map(({ search }) => search.source));
  const failed = new Set(results.filter((r) => r.found === null).map(({ search }) => search.source));
  const answered = results.some((result) => result.found !== null);
  return {
    companies: state.companies.map((company) => {
      const mine = current.filter((r) => companyKey(r.company.name) === companyKey(company.name));
      // Also when it failed: otherwise a source that is down would always be first in line.
      const times = mine.map(({ search }) => [search.id, now] as const);
      return { ...company, searched: { ...company.searched, ...Object.fromEntries(times) } };
    }),
    articles: mergeArticles([...state.articles, ...found], now),
    updatedAt: answered ? now : state.updatedAt,
    failing: [...state.failing.filter((source) => !asked.has(source)), ...failed],
  };
}
