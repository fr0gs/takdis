import type { SyncedCompany } from '../contract.ts';
import { anyOf, contextOf, searchName } from '../relevance.ts';
import { LANGUAGES, type Language } from './languages.ts';
import { article, ask, type FoundArticle, type Search } from './source.ts';

/**
 * The RSS feed of a Google News search. Free, without a key, and only for a personal feed reader:
 * the feed itself says so. The links go through Google to the publisher.
 */
export function googleNews(fetcher: typeof fetch, language: Language): Search {
  return {
    id: `google:${language}`,
    source: 'Google News',
    perDay: Infinity,
    async find(company, days) {
      const query = new URLSearchParams({
        q: googleQuery(company, language, days),
        ...LANGUAGES[language].edition,
      });
      const response = await ask(fetcher, `https://news.google.com/rss/search?${query}`);
      return readFeed(await response.text());
    },
  };
}

/** Google ignores what comes after this many words, without saying so. Each OR is a word too. */
const MAX_WORDS = 32;
const wordCount = (query: string) => query.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;

/**
 * `"Sunday" when:7d (fintech OR neobank) (startup OR founder)`: the name, what the company does, and
 * that it is a startup. Google looks for them in the whole article, so asking for only one of the
 * two groups lets in nearly anything with that name. The days come early, to be sure they count.
 */
export function googleQuery(company: SyncedCompany, language: Language, days: number): string {
  const { topics, startup } = contextOf(company, language);
  const query = (count: number) =>
    [
      `"${searchName(company.name)}" when:${days}d`,
      ...(count > 0 ? [anyOf(topics.slice(0, count))] : []),
      anyOf(startup),
    ].join(' ');
  let count = topics.length;
  while (count > 1 && wordCount(query(count)) > MAX_WORDS) count -= 1;
  return query(count);
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(text: string): string {
  const plain = text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  return plain.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (entity, hex, decimal, name) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? entity;
    const code = hex ? parseInt(hex, 16) : Number(decimal);
    return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
  });
}

/** Throws when it isn't a feed, such as the page that asks whether you are a robot. */
export function readFeed(xml: string): FoundArticle[] {
  if (!/<rss[\s>]/.test(xml)) throw new Error('not a feed');
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  return items.flatMap((item) => {
    const field = (name: string) =>
      decode(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(item)?.[1] ?? '').trim();
    const publisher = field('source');
    const title = field('title');
    const ending = ` - ${publisher}`;
    const found = article({
      // Google adds the publisher to the title.
      title: publisher && title.endsWith(ending) ? title.slice(0, -ending.length) : title,
      url: field('link'),
      publisher,
      publishedAt: field('pubDate'),
      // The description only repeats the title.
      summary: '',
    });
    return found ? [found] : [];
  });
}
