import { currents } from './currents.ts';
import { googleNews } from './google-news.ts';
import { isLanguage, LANGUAGES } from './languages.ts';
import type { Search } from './source.ts';
import { tavily } from './tavily.ts';

export interface SourceOptions {
  /** Two-letter codes, separated by commas. English when empty. */
  languages?: string;
  /** False on a host that Google refuses. */
  google?: boolean;
  /** Without a key, that source is left out. */
  currentsKey?: string;
  tavilyKey?: string;
  fetcher?: typeof fetch;
}

export function createSearches({
  languages,
  google = true,
  currentsKey,
  tavilyKey,
  fetcher = fetch,
}: SourceOptions): Search[] {
  const codes = (languages || 'en').split(',').map((code) => code.trim().toLowerCase());
  const searches: Search[] = [];
  for (const code of new Set(codes)) {
    if (!isLanguage(code)) {
      throw new Error(`"${code}" is not a language. Use: ${Object.keys(LANGUAGES).join(', ')}.`);
    }
    if (google) searches.push(googleNews(fetcher, code));
    if (currentsKey) searches.push(currents(fetcher, code, currentsKey));
  }
  if (tavilyKey) searches.push(tavily(fetcher, tavilyKey));
  // Otherwise the news would just stay empty, without saying why.
  if (searches.length === 0) {
    throw new Error('There is no news source. Set CURRENTS_API_KEY or TAVILY_API_KEY.');
  }
  return searches;
}
