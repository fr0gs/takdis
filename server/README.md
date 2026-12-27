# News server

Searches once a day for news about the companies in the app, and keeps the result for it. It runs on
plain Node, without any package to install. It has no home yet: see [Where to host it](#where-to-host-it).

1. The app sends its companies to `POST /sync`: name, industry, website and campaign links.
2. The server makes its saved list the same. New companies are added; missing ones are deleted, with
   their news. An empty list deletes everything.
3. It answers with the saved news. Only the very first time, it searches before it answers.
4. A timer calls `runDaily`, which searches for every company that wasn't searched in the last day.

A company that is added later has no news until the next run. The app says so.

## Running it

Needs Node 22.18 or newer. Put this in `server/.env`, which git ignores:

```sh
NEWS_SECRET=      # the output of: openssl rand -hex 32
NEWS_LANGUAGES=en # or more: en,es
CURRENTS_API_KEY= # optional, free at https://currentsapi.services
TAVILY_API_KEY=   # optional, free at https://app.tavily.com
```

Then `npm run server`, in the main folder. `PORT`, `HOST` and `NEWS_FILE` can be set too. Without the
two keys, it only uses Google News.

In the app, fill in the address and the same secret under **Settings → News**. The app only accepts
`https`, except for this computer. To try it on a phone with Portfolio Dev, connected by USB and
opened with `npm start`: run `adb reverse tcp:8787 tcp:8787` and use `http://localhost:8787`. On an
emulator, use `http://10.0.2.2:8787`. Expo's round Tools button starts on top of **News**: drag it away.

## What is saved

One text file, `server/data/news.txt`, with the companies and the news. It is encrypted (AES-256-GCM)
with a key made from the shared secret. The same secret lets the app in. The log never names a company.

Whoever has both the file and the secret can read it, and the host has both. The news sources get the
names, industries and websites of the companies, because that is what they search for.

With a new secret the old file can't be read. The server then starts over at the next sync.

## The sources

| | Free plan | What the server uses |
| --- | --- | --- |
| Google News (RSS) | No key. For personal, non-commercial use only | One request a day per company and language |
| [Currents](https://currentsapi.services/en/product/price) | 250 requests a day | At most 120 a day, one per company and language |
| [Tavily](https://docs.tavily.com/documentation/api-credits) | 1,000 searches a month | At most 30 a day, one per company |

With more companies than a source allows, they take turns. Past their limits, Currents and Tavily
answer with an error and not with a bill. For Tavily that is only true while **pay-as-you-go is off**
in its account, so leave it off.

A source searches in one language at a time, except Tavily. `NEWS_LANGUAGES` matters: for a Spanish
company, the English edition of Google News misses most of it.

An article only counts when its title or summary has the name of the company. The search also asks for
its industry, website, platform, or a word such as "startup". A company that is called like an
ordinary word still gets news that is about something else.

## Where to host it

`core` only uses what every host has (`fetch`, `Request`, `Response`, Web Crypto), and the linter
keeps it that way. `node` is the only part for one host. Another one needs three things for
`createNewsApp`: somewhere to keep one text, HTTP requests passed to `handle`, and a timer for
`runDaily`.

| | Cloudflare Workers | Firebase |
| --- | --- | --- |
| Can it send a bill? | Not on the free plan: past a limit, requests fail | Yes. Cloud Functions need the Blaze plan, with a billing account |
| The text | Workers KV | Cloud Storage |
| The timer | A Cron Trigger | A scheduled function |
| Limits | 50 outgoing requests and 10 ms of processor time per run | Far away |

So Cloudflare fits this project's rule of zero cost, and Firebase doesn't. Its limits are why
`createNewsApp` has `searchesPerRun`: with a small number and a Cron Trigger every few minutes, all
companies still get their turn every day. Reading one long Google feed takes 1 to 8 ms, so start low.

Not tried yet: Google may refuse requests from the addresses of a cloud host. Other people have
reported that. The app then says that Google News did not answer.

## Tests

`npm run test:server`, also part of `npm run verify`. They never go online.
