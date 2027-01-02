# Kogu

An Android app that shows startup crowdfunding investments from Crowdcube, Republic Europe (Seedrs)
and Wefunder in one place. The investments come from a CSV file and stay on the phone: there is no
account and no tracking, and Android's cloud backup is turned off for the app.

The app goes online for its own updates, and for exchange rates from
[Frankfurter](https://frankfurter.dev), a free service without keys. The request for rates only
names the currencies (GBP and USD). The app keeps the answer for 24 hours. Without a connection, the last rates are used.

It also goes online for [news](#news), but only after you fill in a server of your own.

All data in this repository is invented.

## The CSV file

The first line names the columns. Settings has a blank template with all of them.

| Column | Needed | |
| --- | --- | --- |
| `platform` | yes | Crowdcube, Republic Europe (or Seedrs), Wefunder |
| `company` | yes | Rounds with the same name are shown as one company |
| `industry`, `country`, `instrument` | | Any text |
| `date` | yes | `2024-03-15` or `15/03/2024`. Can be empty for Republic Europe |
| `currency` | yes | EUR, GBP or USD |
| `amount_invested` | yes | `1.234,56` or `1,234.56`, without a currency symbol |
| `shares`, `share_price` | | |
| `current_value`, `valuation_date` | | Without a value, the amount paid counts |
| `status` | | `active` (when empty), `partially_exited`, `exited`, `written_off` |
| `proceeds` | | Money already received |
| `campaign_link`, `company_website` | | Web addresses, such as `https://example.com` |
| `download_date`, `hand_edited` | | Written by the export. Leave them as they are |

Importing the same file again adds nothing twice. A row is the same investment when its platform,
company, date, currency and amount are the same; the other columns are updated. For Republic
Europe, an empty date matches any date, so a date can be filled in later.

## Sorting the list

**Investments** is sorted by name. **Sort by** above the list changes that, until the app is closed:

| Order | First |
| --- | --- |
| Value | The largest value still held |
| Gain | The biggest gain in money, counting what was received |
| Date | The company that was invested in last |
| Valuation age | The oldest valuation of what is still held. Companies without one follow |

With a search or filters on, only the rounds that a row shows count. While a rate is missing, amounts
in different currencies can't be compared, so the list stays sorted by name and says so.

## Changing an investment by hand

Open a company and tap **Edit** on a round. Date, shares, share price, instrument, current value,
valuation date, status, money received, industry, country and the campaign link can be changed, with
the same checks as an import. Platform, company, currency and amount invested can't: they identify the purchase.

Industries work like tags: tap one that is already in use, or add a new one. One that no investment
has any more drops out of the list. The country comes from a dropdown with a search, with each
country's flag. A country written differently in a file, such as `UK`, stays until you choose one.

What you change is marked **Set by hand**, and from then on:

- **A platform's download never changes it**, also when a newer download says something else. The
  import preview says what it left alone. A changed date is still the same purchase, so nothing is
  added twice.
- **A valuation date stays with its value.** If a download brings a new value for one that you did
  not set, its old date is dropped.
- **Your own CSV file wins**, being your correction: what it fills in differently replaces what is
  stored and counts as set by hand too. An empty cell takes nothing away. The preview shows the
  changes before anything is saved, so look there when importing an old export.

The export has two columns for this. `download_date` is the date that the platform's download states
(`unknown` when it has none), so that a date you change in a spreadsheet updates the investment
instead of adding one. `hand_edited` lists what was set by hand. With both, deleting everything and
importing the export brings it all back. Leave `download_date` empty on a row you add yourself.

## When a value goes up or down

The app keeps what each round was worth over time. So there are two ways to change a value:

- **New value**, under the current value of a round, is for when it is worth more or less than
  before. It asks for the day, and what the round was worth until then stays in its history.
- **Edit** is for a mistake. It replaces the last value, and the wrong one is not kept.

An import decides by itself, and the preview says which of the two it will be:

- A **platform's download** with another value or status adds it, from the day of the import, because
  the file has no valuation dates.
- **Your own CSV file** adds a value when its `valuation_date` is newer than the one in the app.
  Otherwise it is a correction.

The values over time are on two screens: **Insights > Over time** has the whole portfolio, and a
company has its own chart. Each has the value still held plus money received, next to the money
invested. The line goes in steps, because nothing is known about the days between two values. A round
counts as the amount paid until its first value. Today's exchange rates count for every day, so that
only the companies move the line. A round without a date counts from its first value, or from the
start of the chart when it has none.

The history starts with the values that were there when this version was installed. It is not in the
CSV export, and deleting an investment deletes its history.

## Deleting an investment

On **Investments**, swipe a company to the left and tap **Delete**. With a search or filters on, only
the rounds that the row shows are deleted. To delete a single round, open the company and tap
**Delete** on it. The app asks first, and there is no undo. Importing a file that has a deleted round
adds it again, without what you had set by hand.

## Links

A round can have the link to its campaign: tap **Edit** on the round and fill in **Campaign link**.
A company can have the link to its website: tap **Add website** at the top of the company. It is
saved on all its rounds. Both open in the phone's browser.

Only web addresses (`http` and `https`) are accepted, also from a CSV file, and `example.com` is read
as `https://example.com`. The platforms' downloads have no links, so importing one keeps yours.

## News

**News**, at the top of Investments, shows what was published about your companies in the last six
months. It comes from a small server that you run yourself, which searches once a day. How to run it,
and where: [server/README.md](server/README.md).

Fill in its address and the shared secret under **Settings → News**. From then on, opening the news
sends the server the name, industry, website and campaign links of every company, and nothing about
amounts or dates. The server searches for them with Currents, Tavily and, when it runs on a computer,
Google News. The demo companies are never sent.

The list on the phone is the one that counts: a company that you delete is deleted from the server
the next time you open the news. **Stop the news** deletes all of them, and the secret on the phone.

## Fingerprint lock

**Settings → Security → Fingerprint lock** asks for your fingerprint when the app opens, and when you
come back to it after a minute or more. It is off until you turn it on, and both turning it on and
turning it off ask for the fingerprint.

Android also accepts the PIN, pattern or password of the phone, so a broken sensor doesn't lock you
out. The lock hides the screens; it does not encrypt the investments beyond what Android already
does. Exported files are not protected by it, and Android's list of recent apps may still show a
picture of the last screen.

## Crowdcube downloads

The portfolio file from Crowdcube can be imported as it is. These columns are read:

| Crowdcube | Becomes |
| --- | --- |
| Company Name | `company` |
| Share Issue Date, or SEIS Share Issue Date | `date` |
| Total Amount Invested | `amount_invested` and, from its sign, `currency` |
| Total Number of Shares, Share Price at Issue | `shares`, `share_price`; with shares the instrument is Equity |
| Company Status | `status`: Trading is `active`; an unfamiliar one is too, with a warning |

The investment fee and the EIS and SEIS details are not stored. The file has no current value,
industry, country or proceeds. To add them, export from Settings, fill them in and import that file.
A newer Crowdcube download keeps them.

## Republic Europe downloads

The portfolio file from Republic Europe (Seedrs) can be imported as it is. These columns are read:

| Republic Europe | Becomes |
| --- | --- |
| Business | `company` |
| Investment made | `amount_invested` and, from its sign, `currency` |
| Shares | `shares`; with shares the instrument is Equity |
| Current price | `current_value`, as shares times price, while the investment is still held |
| State | `status`; an unfamiliar one is `active`, with a warning |

The company number is not stored. Without a number of shares there is no current value.

The file has no investment dates, so they show as not known. It has no industry, country or proceeds
either. To add them, export from Settings, fill them in and import that file. A newer Republic Europe
download keeps them, and brings the new values.

## Wefunder downloads

The portfolio file from Wefunder can be imported as it is. The file names no currency, so its
amounts are read as US dollars. These columns are read:

| Wefunder | Becomes |
| --- | --- |
| Company | `company` |
| Date Invested | `date` |
| Investment | `amount_invested` |
| Current Value | `current_value`, while the investment is still held |
| Status | `status`; an unfamiliar one is `active`, with a warning |
| Realized Returns | `proceeds`, see below |

Asset Type, Multiple and Unrealized Returns are not stored.

Realized Returns is a gain or loss, so an exited or written off investment received the Investment
plus the Realized Returns. A loss of the whole amount is read as `written_off`. A gain on an
investment that is still held is read as money received, with a warning.

The file has no industry, country, instrument or shares. To add them, export from Settings, fill them
in and import that file. A newer Wefunder download keeps them, and brings the new values.

## Development

Needs Node 22 and Google Chrome.

```sh
npm run verify         # everything that has to pass: lint, types, expo-doctor, tests, browser tests
npm run verify:native  # Maestro flows on a local Android emulator
npm run web            # the app in a browser; forgets everything when the page closes
npm start              # for a phone with the Kogu Dev app
npm run screenshots    # pictures with demo data
npm run server         # the news server, on this computer
```

There are two apps, which can be installed next to each other: **Kogu** and **Kogu Dev**,
for trying out pull requests. `APP_VARIANT` chooses between them.

## Releases

A pull request gets a preview for Kogu Dev and a comment that says whether it needs a new APK.
Merging it sends an update to Kogu, or builds a new APK if the native code changed.

To build an APK by hand (the free plan has 15 builds a month):

```sh
npx eas-cli@latest build --platform android --profile production
npx eas-cli@latest build --platform android --profile development
```
