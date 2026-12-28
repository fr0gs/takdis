// Runs the news server on a computer: HTTP, a file, and a timer. See ../README.md.
import { fileURLToPath } from 'node:url';

import { createNewsApp } from '../core/app.ts';
import { createSearches } from '../core/sources/index.ts';
import { createFileStore } from './file-store.ts';
import { createHttpServer } from './http.ts';

const CHECK_EVERY = 60 * 60 * 1000;

const secret = process.env.NEWS_SECRET;
if (!secret) {
  console.error('Set NEWS_SECRET in server/.env, for example to the output of: openssl rand -hex 32');
  process.exit(1);
}
const file = process.env.NEWS_FILE || fileURLToPath(new URL('../data/news.txt', import.meta.url));
const port = Number(process.env.PORT || 8787);
// Only this computer, unless it is asked for: the secret would cross the network unencrypted.
const host = process.env.HOST || '127.0.0.1';
const log = (line: string) => console.log(`${new Date().toISOString()} ${line}`);

const searches = createSearches({
  languages: process.env.NEWS_LANGUAGES,
  currentsKey: process.env.CURRENTS_API_KEY,
  tavilyKey: process.env.TAVILY_API_KEY,
});
const app = await createNewsApp({ secret, store: createFileStore(file), searches, log });

// Every hour, but each company is only searched once a day. So a restart never skips a day, and a
// computer that was asleep catches up.
const search = () => void app.runDaily().catch((error: Error) => log(error.message));
setInterval(search, CHECK_EVERY);
search();

createHttpServer(app).listen(port, host, () => {
  log(`Listening on http://${host}:${port}, with ${searches.map(({ id }) => id).join(', ')}`);
});
