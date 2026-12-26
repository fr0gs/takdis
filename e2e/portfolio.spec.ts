import { readFile } from 'node:fs/promises';

import { chooseCsv, expect, fixture, loadDemo, openTab, refreshRates, test } from './test';

const COLUMNS =
  'platform,company,industry,country,date,instrument,currency,amount_invested,shares,' +
  'share_price,current_value,valuation_date,status,proceeds,campaign_link,company_website,' +
  'download_date,hand_edited';

test('an empty portfolio offers an import and demo data', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'No investments yet' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import a CSV file' })).toBeVisible();
  await loadDemo(page);
});

test('shows one section, with a total per currency until rates arrive', async ({ page, rates }) => {
  await loadDemo(page);
  const totals = page.getByTestId('totals');
  await expect(totals).toHaveCount(1);
  await expect(totals).toContainText('€4,464.00£2,445.00US$2,650.00');
  await expect(totals).toContainText('One total in EUR needs a rate for GBP and USD');

  rates.online = true;
  await refreshRates(page);
  await expect(page.getByText('Rates updated.')).toBeVisible();
  await expect(page.getByText('1 GBP1.2 EUR')).toBeVisible();
  await openTab(page, 'Overview');

  await expect(totals).toContainText('€9,783.00'); // 4464 + 2445 × 1.2 + 2650 × 0.9
  await expect(totals).toContainText('Total invested€8,835.00');
  await expect(totals).toContainText('Received€1,836.00');
  await expect(totals).toContainText('+€2,784.00 (+31.5%)');
  await expect(totals).not.toContainText('enter a rate');
  await expect(page.getByText('Companies11')).toBeVisible();
  await expect(page.getByText('Converted with the rates of 30 Jun 2025')).toBeVisible();
});

test('the dropdown changes the currency of the total, not of the investments', async ({ page, rates }) => {
  await loadDemo(page);
  rates.online = true;
  await refreshRates(page);
  await expect(page.getByText('Rates updated.')).toBeVisible();
  await openTab(page, 'Overview');

  const totals = page.getByTestId('totals');
  const currency = page.getByRole('combobox', { name: 'Currency of the totals' });
  await expect(currency).toHaveValue('EUR');
  await expect(currency.getByRole('option')).toHaveText(['EUR', 'GBP', 'USD']);
  for (const [choice, value, invested] of [
    ['EUR', '€9,783.00', '€8,835.00'],
    ['GBP', '£8,152.50', '£7,362.50'],
    ['USD', 'US$10,870.00', 'US$9,816.67'],
  ] as const) {
    await currency.selectOption(choice);
    await expect(totals).toContainText(value);
    await expect(totals).toContainText(`Total invested${invested}`);
    await expect(totals).toContainText('(+31.5%)');
    await expect(totals.getByTestId('split-crowdcube')).toHaveText(
      'Crowdcube3 companies · 42%€1,536.00€1,450.00 invested£2,145.00£1,250.00 invested',
    );
    await expect(totals.getByTestId('split-republic_europe')).toHaveText(
      'Republic Europe5 companies · 34%€2,928.00€2,750.00 invested£300.00£700.00 invested',
    );
    await expect(totals.getByTestId('split-wefunder')).toHaveText(
      'Wefunder4 companies · 24%US$2,650.00US$2,550.00 invested',
    );
  }

  // The choice is still there after looking at another tab.
  await openTab(page, 'Investments');
  await openTab(page, 'Overview');
  await expect(totals).toContainText('US$10,870.00');
});

test('fetches rates by itself when the app opens', async ({ page, rates }) => {
  rates.online = true;
  await loadDemo(page);
  await expect(page.getByTestId('totals')).toContainText('€9,783.00');
});

test('says so when rates can’t be fetched', async ({ page }) => {
  await loadDemo(page);
  await refreshRates(page);
  await expect(page.getByRole('alert')).toContainText('Could not get exchange rates.');
});

test('search and filters combine', async ({ page }) => {
  await loadDemo(page);
  await openTab(page, 'Investments');
  const rows = page.getByTestId('company-row');
  await expect(page.getByTestId('list-totals')).toContainText('11 companies');

  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByRole('checkbox', { name: 'Republic Europe' }).click();
  await page.getByRole('checkbox', { name: 'Energy' }).click();
  await page.getByRole('checkbox', { name: 'Robotics' }).click();
  await page.getByRole('button', { name: 'Show 2 companies' }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('Bramblebot Robotics');
  await expect(rows.nth(0)).toContainText('1 of 3 rounds');
  await expect(rows.nth(1)).toContainText('Tidewell Marine');

  await page.getByLabel('Search companies').fill('tide');
  await expect(rows).toHaveCount(1);
  await page.getByRole('button', { name: 'Filters (3)' }).click();
  await page.getByRole('checkbox', { name: 'Portugal' }).click();
  await page.getByRole('checkbox', { name: 'Written off' }).click();
  await page.getByRole('button', { name: 'Show 0 companies' }).click();
  await page.getByRole('button', { name: 'Clear search and filters' }).click();
  await expect(page.getByTestId('list-totals')).toContainText('11 companies');
});

test('tapping a platform on the overview lists its investments', async ({ page }) => {
  await loadDemo(page);
  // A search and a filter from before would hide some of them.
  await openTab(page, 'Investments');
  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByRole('checkbox', { name: 'Energy' }).click();
  await page.getByRole('button', { name: /^Show \d+ compan/ }).click();
  await page.getByLabel('Search companies').fill('tide');

  const rows = page.getByTestId('company-row');
  for (const [platform, label, companies] of [
    ['crowdcube', 'Crowdcube', 3],
    ['republic_europe', 'Republic Europe', 5],
    ['wefunder', 'Wefunder', 4],
  ] as const) {
    await openTab(page, 'Overview');
    await page.getByTestId(`split-${platform}`).click();
    await expect(page.getByRole('tab', { name: 'Investments' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByLabel('Search companies')).toHaveValue('');
    await expect(rows).toHaveCount(companies);
    for (const row of await rows.all()) await expect(row).toContainText(label);
  }

  // It is the same filter as on the filters screen, so it can be changed there.
  await page.getByRole('button', { name: 'Filters (1)' }).click();
  await expect(page.getByRole('checkbox', { name: 'Wefunder' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Energy' })).not.toBeChecked();
});

test('the list of a platform opens at the top', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 560 });
  await loadDemo(page);
  await openTab(page, 'Investments');
  await page.getByTestId('company-row').last().scrollIntoViewIfNeeded();
  await expect(page.getByLabel('Search companies')).not.toBeInViewport();

  await openTab(page, 'Overview');
  await page.getByTestId('split-republic_europe').click();
  await expect(page.getByTestId('company-row')).toHaveCount(5);
  await expect(page.getByLabel('Search companies')).toBeInViewport();
});

test('nothing in the list or the tab bar is cut off or out of line', async ({ page }) => {
  await loadDemo(page);
  await openTab(page, 'Investments');
  const row = page.getByTestId('company-row').filter({ hasText: 'Casa Tejado Solar' });
  const name = await row.getByText('Casa Tejado Solar').boundingBox();
  const value = await row.getByText('€1,536.00').boundingBox();
  expect(value!.y).toBe(name!.y);
  expect(value!.x).toBeGreaterThan(name!.x + name!.width);

  for (const label of ['Overview', 'Investments', 'Settings']) {
    const hidden = await page
      .getByRole('tab', { name: label })
      .getByText(label)
      .evaluate((element) => element.scrollHeight - element.clientHeight);
    expect(hidden).toBeLessThanOrEqual(0);
  }
});

test('a company shows every round in the currency that was paid', async ({ page }) => {
  await loadDemo(page);
  await openTab(page, 'Investments');
  await page.getByTestId('company-row').filter({ hasText: 'Bramblebot Robotics' }).click();
  const rounds = page.getByTestId('round');
  await expect(rounds).toHaveCount(3);
  await expect(rounds.nth(0)).toContainText('PlatformRepublic Europe');
  await expect(rounds.nth(0)).toContainText('InstrumentConvertible');
  await expect(rounds.nth(0)).toContainText('Not known, counts as the amount paid');
  await expect(rounds.nth(2)).toContainText('Shares400');
  await expect(rounds.nth(2)).toContainText('£1,320.00 on 30 Jun 2025');
  await expect(rounds.nth(2)).toContainText('+£820.00 (+164%)');
});

test('a company name with special characters opens', async ({ page }) => {
  await loadDemo(page);
  await openTab(page, 'Investments');
  await page.getByTestId('company-row').filter({ hasText: 'Harbor & Finch Coffee' }).click();
  await expect(page.getByTestId('round')).toHaveCount(1);
});

test('imports a Crowdcube download as it is', async ({ page }) => {
  await page.goto('/import');
  await chooseCsv(page, fixture('crowdcube.csv'));
  const summary = page.getByTestId('import-summary');
  await expect(summary).toHaveText('New2Changed0Already imported0With errors1');
  await expect(page.getByText("Crowdcube's fee is not counted")).toBeVisible();
  await expect(page.getByTestId('failed-row')).toContainText('Share Issue Date: This value is');
  await expect(page.getByTestId('planned-row').filter({ hasText: 'MARZIPAN' })).toContainText(
    'Crowdcube calls this company "Dissolved"',
  );
  await page.getByRole('button', { name: 'Import 2 investments' }).click();
  await expect(page.getByTestId('company-row')).toHaveCount(2);
});

test('imports a Republic Europe download, which has no dates', async ({ page }) => {
  await page.goto('/import');
  await chooseCsv(page, fixture('republic-europe.csv'));
  const summary = page.getByTestId('import-summary');
  await expect(summary).toHaveText('New3Changed0Already imported0With errors0');
  await expect(page.getByText('The file has no investment dates')).toBeVisible();
  const planned = page.getByTestId('planned-row');
  await expect(planned.filter({ hasText: 'QUOKKA' })).toContainText('Date not known');
  await expect(planned.filter({ hasText: 'Walrus' })).toContainText('no number of shares');
  await page.getByRole('button', { name: 'Import 3 investments' }).click();
  // 90 × 3 pounds. In euros 400 × 3, and 150 for the one without shares.
  await expect(page.getByTestId('list-totals')).toContainText('£270.00');
  await expect(page.getByTestId('list-totals')).toContainText('€1,350.00');
  await page.getByTestId('company-row').filter({ hasText: 'QUOKKA' }).click();
  await expect(page.getByTestId('round')).toContainText('Date not known');
});

test('imports a Wefunder download as it is', async ({ page }) => {
  await page.goto('/import');
  await chooseCsv(page, fixture('wefunder.csv'));
  const summary = page.getByTestId('import-summary');
  await expect(summary).toHaveText('New3Changed0Already imported0With errors0');
  await expect(page.getByText('amounts are in US dollars')).toBeVisible();
  await page.getByRole('button', { name: 'Import 3 investments' }).click();
  await expect(page.getByTestId('company-row')).toHaveCount(3);
  // 1,500 and 250 are still held, and the exit returned 200 + 300.
  await expect(page.getByTestId('list-totals')).toContainText(
    'US$1,850.00 now, US$1,800.00 invested',
  );
});

test('keeps the investments of one platform when the file of another is added', async ({ page }) => {
  await page.goto('/import');
  await chooseCsv(page, fixture('wefunder.csv'));
  await page.getByRole('button', { name: 'Import 3 investments' }).click();
  await openTab(page, 'Settings');
  await page.getByRole('button', { name: 'Import a CSV file' }).click();
  await chooseCsv(page, fixture('crowdcube.csv'));
  await page.getByRole('button', { name: 'Import 2 investments' }).click();
  await expect(page.getByTestId('company-row')).toHaveCount(5);
});

test('imports a file after a preview, and never adds a row twice', async ({ page }) => {
  await loadDemo(page);
  await openTab(page, 'Settings');
  await page.getByRole('button', { name: 'Import a CSV file' }).click();
  await chooseCsv(page, fixture('investments.csv'));

  const summary = page.getByTestId('import-summary');
  await expect(summary).toHaveText('New2Changed0Already imported0With errors2');
  const failed = page.getByTestId('failed-row');
  await expect(failed.nth(0)).toContainText('Line 4: Nonsense Test Labs');
  await expect(failed.nth(0)).toContainText('date: "2022-02-31" is not a real date.');
  await expect(failed.nth(0)).toContainText('amount_invested: "£100" is not a number.');
  await expect(failed.nth(1)).toContainText('platform: "Kickstarter" is not a known platform.');
  await expect(page.getByText('Importing removes the invented demo investments.')).toBeVisible();
  await page.getByRole('button', { name: 'Import 2 investments' }).click();

  const totals = page.getByTestId('list-totals');
  await expect(totals).toContainText('2 companies');
  await expect(totals).toContainText('€2,500.00 now, €1,734.56 invested');

  await openTab(page, 'Settings');
  await page.getByRole('button', { name: 'Import a CSV file' }).click();
  await chooseCsv(page, fixture('investments.csv'));
  await expect(summary).toHaveText('New0Changed0Already imported2With errors2');
  await expect(page.getByText('There is nothing new to import')).toBeVisible();

  // The same purchases written the European way, with one new value and one corrected row.
  await chooseCsv(page, fixture('investments-corrected.csv'));
  await expect(summary).toHaveText('New1Changed1Already imported1With errors0');
  await expect(page.getByText('Changes: current value, valuation date')).toBeVisible();
  await page.getByRole('button', { name: 'Import 2 investments' }).click();
  await expect(totals).toContainText('3 companies');
  await expect(totals).toContainText('€3,100.50 now, €1,834.56 invested');
});

test('explains why a file can’t be read', async ({ page }) => {
  await page.goto('/import');
  await chooseCsv(page, fixture('not-investments.csv'));
  await expect(page.getByRole('alert')).toContainText('The first line must name the columns.');
});

test('exports everything and a blank template', async ({ page }) => {
  await loadDemo(page);
  await openTab(page, 'Settings');
  const download = async (name: string) => {
    const started = page.waitForEvent('download');
    await page.getByRole('button', { name }).click();
    const file = await started;
    return { name: file.suggestedFilename(), path: await file.path() };
  };

  const template = await download('Save a blank template');
  expect(template.name).toBe('portfolio-template.csv');
  expect((await readFile(template.path, 'utf8')).replace('\ufeff', '').trim()).toBe(COLUMNS);

  const all = await download('Save all investments');
  expect(all.name).toMatch(/^portfolio-demo-\d{4}-\d{2}-\d{2}\.csv$/);
  const lines = (await readFile(all.path, 'utf8')).replace('\ufeff', '').trim().split('\r\n');
  expect(lines).toHaveLength(15);
  expect(lines[0]).toBe(COLUMNS);

  // The export can be imported again.
  await page.getByRole('button', { name: 'Import a CSV file' }).click();
  await chooseCsv(page, all.path);
  await expect(page.getByTestId('import-summary')).toContainText('New14');
  await expect(page.getByTestId('import-summary')).toContainText('With errors0');
});

test('deletes everything only after asking', async ({ page }) => {
  await loadDemo(page);
  await openTab(page, 'Settings');
  await page.getByRole('button', { name: 'Delete demo data' }).click();
  await page.getByRole('button', { name: 'Keep them' }).click();
  await page.getByRole('button', { name: 'Delete demo data' }).click();
  await page.getByRole('button', { name: 'Yes, delete demo data' }).click();
  await openTab(page, 'Overview');
  await expect(page.getByRole('heading', { name: 'No investments yet' })).toBeVisible();
});

test('settings shows the version and the update ID', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByText('Version1.0.0')).toBeVisible();
  await expect(page.getByText('Update IDNone, as installed')).toBeVisible();
});

for (const [scheme, background] of [
  ['light', 'rgb(255, 255, 255)'],
  ['dark', 'rgb(25, 25, 25)'],
] as const) {
  test(`follows the ${scheme} setting and fits the screen`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await loadDemo(page);
    for (const tab of ['Overview', 'Investments', 'Settings'] as const) {
      await openTab(page, tab);
      const heading = page.getByRole('heading', { name: tab, exact: true });
      await expect(heading).toBeVisible();
      const seen = await heading.evaluate((element) => {
        let node: Element | null = element;
        while (node && getComputedStyle(node).backgroundColor === 'rgba(0, 0, 0, 0)') {
          node = node.parentElement;
        }
        return {
          background: node && getComputedStyle(node).backgroundColor,
          overflow: document.documentElement.scrollWidth - window.innerWidth,
        };
      });
      expect(seen).toEqual({ background, overflow: 0 });
    }
  });
}
