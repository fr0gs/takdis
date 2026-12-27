import type { NewsArticle, SyncedCompany } from '../contract.ts';

export type FoundArticle = Omit<NewsArticle, 'companies'>;

/** One question to one news source, in one language. It costs one request. */
export interface Search {
  /** Remembered with each company, so it must not change. */
  id: string;
  /** The name of the source, as the app shows it. */
  source: string;
  /** What the source's free plan allows in a day, for all its searches together. */
  perDay: number;
  /** What was published about the company in the last days, best match first. */
  find(company: SyncedCompany, days: number, now: number): Promise<FoundArticle[]>;
}

const TIMEOUT_MS = 10_000;

/**
 * Errors say what the source answered but never what was asked: they end up in the host's log, and
 * the names of the companies are only stored encrypted.
 */
export async function ask(
  fetcher: typeof fetch,
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  let response: Response;
  try {
    response = await fetcher(url, {
      ...init,
      headers: { 'User-Agent': 'news-reader/1.0', ...init.headers },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new Error('no answer');
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

/** Null for what can't be shown: no title, no usable date, or a link that isn't a web page. */
export function article(found: Record<keyof FoundArticle, unknown>): FoundArticle | null {
  const [title, url, publisher, publishedAt, summary] = [
    found.title,
    found.url,
    found.publisher,
    found.publishedAt,
    found.summary,
  ].map((value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''));
  const time = Date.parse(publishedAt!);
  if (!title || !/^https?:\/\/\S+$/i.test(url!) || Number.isNaN(time)) return null;
  return {
    title: shorten(title, 300),
    url: url!,
    publisher: publisher!,
    publishedAt: new Date(time).toISOString(),
    summary: shorten(summary!, 280),
  };
}

function shorten(text: string, length: number): string {
  if (text.length <= length) return text;
  return `${text.slice(0, length).replace(/\s+\S*$/, '')}…`;
}
