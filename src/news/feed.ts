import type { Company } from '@/portfolio/companies';

import type { NewsArticle, NewsFeed, SyncRequest } from '../../server/core/contract';

export type { NewsArticle, NewsFeed } from '../../server/core/contract';

/** What the news server gets to know: which companies, and nothing about the investments in them. */
export function syncRequest(companies: readonly Company[]): SyncRequest {
  return {
    companies: companies.map(({ name, industry, website, rounds }) => ({
      name,
      industry,
      website,
      campaignLinks: [...new Set(rounds.map((round) => round.campaignLink).filter(Boolean))],
    })),
  };
}

const isText = (value: unknown): value is string => typeof value === 'string';
const texts = (value: unknown): string[] => (Array.isArray(value) ? value.filter(isText) : []);

function readArticle(value: unknown): NewsArticle | null {
  const { title, url, publisher, publishedAt, summary, companies } = (value ?? {}) as Record<
    string,
    unknown
  >;
  // Only web pages, so that a link from the news can't open another app.
  if (!isText(title) || !isText(url) || !/^https?:\/\/\S+$/.test(url)) return null;
  if (!isText(publishedAt) || !/^\d{4}-\d{2}-\d{2}T/.test(publishedAt)) return null;
  return {
    title,
    url,
    publishedAt,
    publisher: isText(publisher) ? publisher : '',
    summary: isText(summary) ? summary : '',
    companies: texts(companies),
  };
}

/** Null when it isn't a feed, such as the page of another server at that address. */
export function readNewsFeed(body: unknown): NewsFeed | null {
  const { articles, updatedAt, waiting, failing } = (body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(articles)) return null;
  return {
    articles: articles.map(readArticle).filter((article) => article !== null),
    updatedAt: isText(updatedAt) && !Number.isNaN(Date.parse(updatedAt)) ? updatedAt : null,
    waiting: texts(waiting),
    failing: texts(failing),
  };
}
