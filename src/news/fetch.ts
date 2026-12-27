import type { Company } from '@/portfolio/companies';

import { readNewsFeed, syncRequest, type NewsFeed } from './feed';
import type { NewsServer } from './server';

/** The first time, the server only answers when it has searched for every company. */
const TIMEOUT_MS = 90_000;
/** Deleting the list is quick. */
const EMPTY_TIMEOUT_MS = 15_000;

/**
 * Sends the companies to the news server, which makes its own list the same, and returns the news it
 * has. Without companies, the server deletes everything.
 */
export async function syncNews(
  { url, secret }: NewsServer,
  companies: readonly Company[],
): Promise<NewsFeed> {
  const controller = new AbortController();
  const timeout = companies.length > 0 ? TIMEOUT_MS : EMPTY_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(`${url}/sync`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(syncRequest(companies)),
      signal: controller.signal,
    }).catch(() => null);
    if (controller.signal.aborted) {
      throw new Error('The news server is taking long. It may still be searching: try again in a minute.');
    }
    if (!response) throw new Error('Could not reach the news server. Check the connection and try again.');
    if (response.status === 401) {
      throw new Error('The news server does not accept the shared secret. Change it in Settings.');
    }
    if (!response.ok) {
      throw new Error(`The news server could not get the news (${response.status}). Try again later.`);
    }
    const feed = readNewsFeed(await response.json().catch(() => null));
    if (!feed) throw new Error('That address does not answer like the news server. Check it in Settings.');
    return feed;
  } finally {
    clearTimeout(timer);
  }
}
