import { hostOf } from '../companies.ts';
import { booleanQuery } from '../relevance.ts';
import { LANGUAGES, type Language } from './languages.ts';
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
        query: booleanQuery(company, LANGUAGES[language].words),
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
