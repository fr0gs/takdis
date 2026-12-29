// Runs the news server on Cloudflare Workers. See ../README.md.
import { createNewsApp, type NewsApp } from '../core/app.ts';
import { createSearches } from '../core/sources/index.ts';

/** The free plan allows 50 outgoing requests in a run, and a redirect counts as one too. */
const SEARCHES_PER_RUN = 20;

interface Env {
  NEWS: { getByName(name: string): { fetch(request: Request): Promise<Response> } };
  NEWS_SECRET: string;
  NEWS_LANGUAGES?: string;
  CURRENTS_API_KEY?: string;
  TAVILY_API_KEY?: string;
}

interface DurableObjectState {
  storage: {
    get(key: string): Promise<string | undefined>;
    put(key: string, value: string): Promise<void>;
  };
}

/**
 * There is only one, so changes wait for each other like they do on a computer. It also gets 30
 * seconds of processor time on the free plan, and a Worker only 10 ms.
 */
export class NewsServer {
  private readonly app: Promise<NewsApp>;

  constructor({ storage }: DurableObjectState, env: Env) {
    this.app = createNewsApp({
      secret: env.NEWS_SECRET ?? '',
      store: {
        read: async () => (await storage.get('news')) ?? null,
        write: (text) => storage.put('news', text),
      },
      searches: createSearches({
        languages: env.NEWS_LANGUAGES,
        // It answers Cloudflare with an error, or with the page that asks whether you are a robot.
        google: false,
        currentsKey: env.CURRENTS_API_KEY,
        tavilyKey: env.TAVILY_API_KEY,
      }),
      searchesPerRun: SEARCHES_PER_RUN,
      log: console.log,
    });
  }

  async fetch(request: Request): Promise<Response> {
    const app = await this.app;
    if (new URL(request.url).pathname !== '/daily') return app.handle(request);
    await app.runDaily().catch((error: Error) => console.log(error.message));
    return new Response(null, { status: 204 });
  }
}

const worker = {
  fetch(request: Request, env: Env): Promise<Response> | Response {
    // Nothing else gets through, so only the timer can ask for `/daily`.
    if (new URL(request.url).pathname !== '/sync') return new Response('Not found.', { status: 404 });
    return env.NEWS.getByName('news').fetch(request);
  },
  async scheduled(_event: unknown, env: Env): Promise<void> {
    await env.NEWS.getByName('news').fetch(new Request('https://news/daily'));
  },
};

export default worker;
