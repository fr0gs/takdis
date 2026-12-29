# News server

Searches once a day for news about the companies in the app, and keeps the result for it. It runs for
free [on Cloudflare](#on-cloudflare), so that the phone can always reach it, or
[on a computer](#on-a-computer) with plain Node. Neither needs a package in this project.

1. The app sends its companies to `POST /sync`: name, industry, website and campaign links.
2. The server makes its saved list the same. New companies are added; missing ones are deleted, with
   their news. An empty list deletes everything.
3. It answers with the saved news. Only the very first time, it searches before it answers.
4. A timer calls `runDaily` every hour. It searches for every company that wasn't searched in the last
   day: 180 days back the first time, and 7 days after that. Currents never looks further back than 7.

A company that is added later has no news until the next run. The app says so.

## Settings

Both need Node 22.19 or newer on your computer, and this in `server/.env`, which git ignores:

```sh
NEWS_SECRET=      # the output of: openssl rand -hex 32
NEWS_LANGUAGES=en # or more: en,es
CURRENTS_API_KEY= # free at https://currentsapi.services
TAVILY_API_KEY=   # free at https://app.tavily.com
```

On a computer both keys are optional, because it also uses Google News. Cloudflare needs at least one.

In the app, fill in the address and the same secret under **Settings → News**. Use one app for each
server: Portfolio and Portfolio Dev would replace each other's list.

## On Cloudflare

Run these in the main folder.

1. [Create an account](https://dash.cloudflare.com/sign-up/workers-and-pages) and stay on the **Free**
   plan. Past a limit, requests then fail. Only the paid plan can send a bill.
2. Log in, which opens the browser:

   ```sh
   npx wrangler@4 login
   ```

3. Put the server online, with everything in `server/.env` as encrypted secrets. The first time, it can
   ask for a name for your `workers.dev` address:

   ```sh
   npx wrangler@4 deploy --config server/cloudflare/wrangler.jsonc --secrets-file server/.env
   ```

4. It prints the address, `https://portfolio-news.YOUR-NAME.workers.dev`. Check that it knows the
   secret. The right answer is `Not a list of companies.`, and nothing changes on the server:

   ```sh
   curl -X POST -d '{}' -H "Authorization: Bearer $(sed -n 's/^NEWS_SECRET=//p' server/.env)" \
     https://portfolio-news.YOUR-NAME.workers.dev/sync
   ```

5. Fill in the address in the app, without `/sync`. To not type the secret, connect the phone with USB
   debugging, tap **Shared secret**, and run:

   ```sh
   adb shell input text "$(sed -n 's/^NEWS_SECRET=//p' server/.env)"
   ```

Keep the address out of this repository. Without the secret nobody gets in, but anyone who knows it can
use up the free requests of the day.

**Merging a pull request updates the app, but not this server.** Do step 3 again after a change of
`server` or of `server/.env`. A key that is no longer in that file stays on the server until you run
`npx wrangler@4 secret delete <name> --name portfolio-news`.

`npx wrangler@4 tail portfolio-news` shows the log while it happens, and the dashboard keeps it for a
few days. To take the server offline, press **Stop the news** in the app, and then run
`npx wrangler@4 delete --config server/cloudflare/wrangler.jsonc`.

### How it fits in the free plan

| | Free plan | What the server uses |
| --- | --- | --- |
| Outgoing requests | 50 per run | At most 20 searches per run, because a redirect counts too |
| Processor time | 10 ms per run of a Worker, 30 seconds in a Durable Object | Everything happens in the Durable Object |
| Requests | 100,000 a day | One for each time the news is opened, and 24 for the timer |

The timer runs every hour, and each source still looks for a company only once a day. With two languages
and both keys that is 3 searches per company, so a run covers 6 or 7 of them. With many companies, the
first sync doesn't have news about all of them yet. The app says which ones are waiting.

There is one Durable Object, which keeps the text. Workers KV could keep it too, but it can answer with
an old version for a minute, and then a search would bring back a company that was just deleted.

There is no Google News here. In December 2026 it refused every request from Cloudflare, with an error
or with the page that asks whether you are a robot. The same search works from a computer at home.

## On a computer

`npm run server`, in the main folder. `PORT`, `HOST` and `NEWS_FILE` can be set too.

The app only accepts `https`, except for this computer. To try it on a phone with Portfolio Dev,
connected by USB and opened with `npm start`: run `adb reverse tcp:8787 tcp:8787` and use
`http://localhost:8787`. On an emulator, use `http://10.0.2.2:8787`.

Portfolio Dev opened with `npm start` also accepts the computer's address on the home network, without
USB: start the server with `HOST=0.0.0.0 npm run server` and use `http://<address>:8787`. The secret
and the companies then cross the Wi-Fi unencrypted. A firewall on the computer has to allow the port.

Expo's round Tools button starts on top of **News**: drag it away.

## What is saved

One text with the companies and the news: the file `server/data/news.txt`, or an entry in the Durable
Object on Cloudflare. It is encrypted (AES-256-GCM) with a key made from the shared secret. The same
secret lets the app in. The log never names a company.

Whoever has both the text and the secret can read it, and Cloudflare has both. The news sources get the
names, industries and websites of the companies, because that is what they search for.

With a new secret the old text can't be read. The server then starts over at the next sync.

## The sources

| | Free plan | What the server uses |
| --- | --- | --- |
| Google News (RSS) | No key. For personal, non-commercial use only | One request a day per company and language, and none on Cloudflare |
| [Currents](https://currentsapi.services/en/product/price) | 250 requests a day | At most 120 a day, one per company and language |
| [Tavily](https://docs.tavily.com/documentation/api-credits) | 1,000 searches a month | At most 30 a day, one per company |

With more companies than a source allows, they take turns. Past their limits, Currents and Tavily
answer with an error and not with a bill. For Tavily that is only true while **pay-as-you-go is off**
in its account, so leave it off.

A source searches in one language at a time, except Tavily. `NEWS_LANGUAGES` matters: for a Spanish
company, the English edition of Google News misses most of it.

## Which news counts

Many startups are called like a person, a town or an ordinary word. So the name alone is not enough,
and has to be in the title or summary:

- **Google News** has to find the name, something about the industry or the website, **and** a word
  about startups, such as "startup", "founder" or "crowdfunding".
- **Currents** has to find the name and something about the industry or the website. It only searches
  the headline and the summary, which rarely have all three.
- **Tavily** gets the same in a sentence.

So **fill in the industry and the website** in the app. Without an industry, any startup or person with
that name counts. `core/topics.ts` has the common industries, with words for them in each language:
"Finance" searches for "fintech", "neobank" and so on. Another industry is searched as it was typed,
so it only finds news in that language.

After a change of the industry or website, the server deletes the news about that company and searches
again at the next run.

Two things to know before changing the words:

- Google ignores everything after about 32 words, including `OR`, without saying so.
- Google also searches the menus of a page. "Business", "company", "finance" and "health" are on nearly
  every news site, so they let everything in.

News that was found with older words stays for up to 180 days, and a company that was searched before
isn't searched that far back again. To start over, press **Stop the news** in the app, and fill in the
server again.

A company that is called like a word in many headlines, such as "Sunday", still gets some news that is
about something else.

## Another host

`core` only uses what every host has (`fetch`, `Request`, `Response`, Web Crypto), and the linter
keeps it that way. `node` and `cloudflare` are the only parts for one host. Another one needs three
things for `createNewsApp`: somewhere to keep one text, HTTP requests passed to `handle`, and a timer
for `runDaily`. For a host that limits the requests of one run, there is `searchesPerRun`.

Firebase doesn't fit this project's rule of zero cost: Cloud Functions need the Blaze plan, which has a
billing account and can send a bill.

## Tests

`npm run test:server`, also part of `npm run verify`. They never go online.
