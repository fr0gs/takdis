import { booleanQuery } from '../relevance.ts';
import { LANGUAGES, type Language } from './languages.ts';
import { article, ask, type FoundArticle, type Search } from './source.ts';

/**
 * The RSS feed of a Google News search. Free, without a key, and only for a personal feed reader:
 * the feed itself says so. The links go through Google to the publisher.
 */
export function googleNews(fetcher: typeof fetch, language: Language): Search {
  const { edition, words } = LANGUAGES[language];
  return {
    id: `google:${language}`,
    source: 'Google News',
    perDay: Infinity,
    async find(company, days) {
      const query = new URLSearchParams({
        q: `${booleanQuery(company, words)} when:${days}d`,
        ...edition,
      });
      const response = await ask(fetcher, `https://news.google.com/rss/search?${query}`);
      return readFeed(await response.text());
    },
  };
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
