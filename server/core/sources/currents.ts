import { hostOf } from '../companies.ts';
import type { SyncedCompany } from '../contract.ts';
import { anyOf, contextOf, searchName } from '../relevance.ts';
import type { Language } from './languages.ts';
import { article, ask, type FoundArticle, type Search } from './source.ts';

/**
 * https://currentsapi.services/en/docs/search. The free plan has 250 requests a day and answers with
 * an error after that, never with a bill. It only looks 7 days back, which is also its default.
 */
export function currents(fetcher: typeof fetch, language: Language, key: string): Search {
  return {
    id: `currents:${language}`,
    source: 'Currents',
    // Two searches can fall on the same day for Currents, which starts at midnight UTC.
    perDay: 120,
    async find(company) {
      const query = new URLSearchParams({
        query: currentsQuery(company, language),
        language,
        page_size: '20',
      });
      const response = await ask(fetcher, `https://api.currentsapi.services/v1/search?${query}`, {
        headers: { Authorization: `Bearer ${key}` },
      });
      return readCurrents(await response.json());
    },
  };
}

/**
 * `"Sunday" AND (fintech OR neobank)`. Currents only searches the headline and the summary, so asking
 * for a word about startups as well, like Google does, finds next to nothing.
 */
export function currentsQuery(company: SyncedCompany, language: Language): string {
  const { topics, startup } = contextOf(company, language);
  return `"${searchName(company.name)}" AND ${anyOf(topics.length > 0 ? topics : startup)}`;
}

export function readCurrents(body: unknown): FoundArticle[] {
  const { news } = (body ?? {}) as { news?: unknown };
  if (!Array.isArray(news)) throw new Error('unexpected answer');
  return news.flatMap((item: Record<string, unknown> | null) => {
    const found = article({
      title: item?.title,
      url: item?.url,
      publisher: hostOf(String(item?.url)),
      publishedAt: item?.published,
      summary: item?.description,
    });
    return found ? [found] : [];
  });
}
