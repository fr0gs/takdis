import { hostOf } from '../companies.ts';
import type { SyncedCompany } from '../contract.ts';
import { platformsOf, searchName } from '../relevance.ts';
import { article, ask, type FoundArticle, type Search } from './source.ts';

const DAY = 24 * 60 * 60 * 1000;

/**
 * https://docs.tavily.com/documentation/api-reference/endpoint/search. The free plan has 1,000
 * searches a month. Past that it answers with an error, unless pay-as-you-go is turned on in the
 * account. It searches in every language at once.
 */
export function tavily(fetcher: typeof fetch, key: string): Search {
  return {
    id: 'tavily',
    source: 'Tavily',
    perDay: 30,
    async find(company, days, now) {
      const response = await ask(fetcher, 'https://api.tavily.com/search', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: tavilyQuery(company),
          topic: 'news',
          // The other depths can cost two credits.
          search_depth: 'basic',
          chunks_per_source: 1,
          max_results: 10,
          start_date: new Date(now - days * DAY).toISOString().slice(0, 10),
          filter_by_published_date: true,
        }),
      });
      return readTavily(await response.json());
    },
  };
}

/** It reads the question like a person does, so it gets a sentence. */
export function tavilyQuery(company: SyncedCompany): string {
  const { name, industry, website } = company;
  const context = [industry, hostOf(website), ...platformsOf(company)].filter(Boolean).join(', ');
  const about = `"${searchName(name)}"${context && ` (${context})`}`;
  return `Business and startup investing news about the startup ${about}`;
}

export function readTavily(body: unknown): FoundArticle[] {
  const { results } = (body ?? {}) as { results?: unknown };
  if (!Array.isArray(results)) throw new Error('unexpected answer');
  return results.flatMap((item: Record<string, unknown> | null) => {
    const found = article({
      title: item?.title,
      url: item?.url,
      publisher: hostOf(String(item?.url)),
      publishedAt: item?.published_date,
      summary: item?.content,
    });
    return found ? [found] : [];
  });
}
