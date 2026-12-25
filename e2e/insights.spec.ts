import type { Page } from '@playwright/test';

import { chooseCsv, expect, fixture, loadDemo, openTab, test } from './test';

// The ages of valuations depend on the day.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'));
});

const bars = (page: Page, graph: string) => page.getByTestId(graph).getByTestId('bar');

async function demoWithRates(page: Page, rates: { online: boolean }) {
  rates.online = true;
  await loadDemo(page);
  await openTab(page, 'Insights');
}

/** Chooses a CSV that is made up by the test, on the import screen. */
async function importRows(page: Page, rows: string[]) {
  const header = 'platform,company,industry,country,date,currency,amount_invested,current_value,status';
  await page.goto('/import');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a CSV file' }).click();
  await (await chooser).setFiles({
    name: 'many.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from([header, ...rows].join('\n')),
  });
  await page.getByRole('button', { name: `Import ${rows.length} investments` }).click();
  await expect(page.getByTestId('company-row').first()).toBeVisible();
}

test('an empty portfolio has no graphs', async ({ page }) => {
  await page.goto('/insights');
  await expect(page.getByText('No investments yet.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import a CSV file' })).toBeVisible();
  await expect(page.getByTestId('bar')).toHaveCount(0);
});

test('shows the multiple of every company, best first', async ({ page, rates }) => {
  await demoWithRates(page, rates);
  const multiples = bars(page, 'multiples');
  await expect(multiples).toContainText([
    'Pinefold Finance2.95×€1,416.00 from €480.00 invested',
    'Nimbus Ledger1.80×€810.00 from €450.00 invested',
    'Bramblebot Robotics1.58×€2,934.00 from €1,860.00 invested · 1 of 3 rounds without a current value',
    'Tidewell Marine',
    'Casa Tejado Solar1.28×',
    'Quillmark Learning',
    'Harbor & Finch Coffee1.00×',
    'Petal Diagnostics1.00×€675.00 from €675.00 invested · no current value',
    'Lumi Kettle0.80×',
    'Dotty Oat Foods0.00×',
    'Skyloft Gardens0.00×',
  ]);
  await expect(page.getByTestId('insights-top')).toContainText(
    '2 investments without a current value count as the amount paid.',
  );
  // Eleven companies are few enough to show them all.
  await expect(page.getByRole('button', { name: /^Show all/ })).toHaveCount(0);
});

test('shows what was invested per year and where the value is now', async ({ page, rates }) => {
  await demoWithRates(page, rates);
  await expect(page.getByTestId('insights-top')).toContainText(
    'Converted with the rates of 30 Jun 2025.',
  );
  await expect(bars(page, 'years')).toHaveText([
    '2018€480.001 investment',
    '2019€250.001 investment',
    '2020€870.002 investments',
    '2021€2,700.003 investments',
    '2022€1,700.003 investments',
    '2023€2,475.003 investments',
    '2024€360.001 investment',
  ]);
  await expect(bars(page, 'industries')).toHaveText([
    'Energy€3,624.0037% · 2 companies',
    'Robotics€2,934.0030% · 1 company',
    'Food & drink€900.009% · 1 company',
    'Fintech€810.008% · 1 company',
    'Health€675.007% · 1 company',
    'Education€560.006% · 1 company',
    'Consumer€280.003% · 1 company',
  ]);
  // Nothing is held in Ireland any more.
  await expect(bars(page, 'countries')).toHaveText([
    'United Kingdom€2,934.0030% · 1 company',
    'United States€2,385.0024% · 3 companies',
    'Portugal€2,088.0021% · 1 company',
    'Spain€1,536.0016% · 1 company',
    'Estonia€560.006% · 1 company',
    'Germany€280.003% · 1 company',
  ]);
  await expect(bars(page, 'valuation-ages')).toHaveText([
    'Under 6 months€1,536.0016% · 1 investment',
    '6 to 12 months€6,032.0062% · 6 investments',
    '1 to 2 years€1,180.0012% · 2 investments',
    '2 years or more€0.00No investments',
    'No current value€1,035.0011% · 2 investments',
  ]);
});

test('the bars are as long as their numbers', async ({ page, rates }) => {
  await demoWithRates(page, rates);
  const width = async (graph: string, label: string) =>
    (await bars(page, graph).filter({ hasText: label }).getByTestId('bar-fill').boundingBox())!.width;
  const energy = await width('industries', 'Energy');
  expect((await width('industries', 'Robotics')) / energy).toBeCloseTo(2934 / 3624, 2);
  const best = await width('multiples', 'Pinefold');
  expect((await width('multiples', 'Lumi')) / best).toBeCloseTo(0.8 / 2.95, 2);
  await expect(bars(page, 'multiples').filter({ hasText: 'Skyloft' }).getByTestId('bar-fill')).toHaveCount(0);
});

test('the dropdown changes the currency of the amounts, not the multiples', async ({ page, rates }) => {
  await demoWithRates(page, rates);
  const currency = page.getByRole('combobox', { name: 'Currency of the graphs' });
  await expect(currency).toHaveValue('EUR');
  await currency.selectOption('GBP');
  await expect(bars(page, 'multiples').first()).toContainText(
    'Pinefold Finance2.95×£1,180.00 from £400.00 invested',
  );
  await expect(bars(page, 'industries').first()).toContainText('Energy£3,020.0037%');
  await expect(bars(page, 'years').first()).toContainText('2018£400.00');
});

test('never mixes currencies while there is no rate', async ({ page }) => {
  await loadDemo(page);
  await openTab(page, 'Insights');
  await expect(page.getByText('Graphs in EUR need a rate for GBP and USD')).toBeVisible();
  await expect(page.getByRole('button', { name: 'See exchange rates' }).last()).toBeVisible();
  for (const graph of ['multiples', 'years', 'industries', 'countries', 'valuation-ages']) {
    for (const [code, symbol, others] of [
      ['EUR', '€', /£|\$/],
      ['GBP', '£', /€|\$/],
      ['USD', 'US$', /€|£/],
    ] as const) {
      const set = page.getByTestId(`${graph}-${code}`);
      await expect(set).toContainText(`Paid in ${code}`);
      await expect(set).toContainText(symbol);
      await expect(set).not.toContainText(others);
    }
  }
  await expect(bars(page, 'multiples-GBP')).toContainText(['Pinefold Finance2.95×', 'Bramblebot']);
});

test('keeps what a platform download does not say in groups of their own', async ({ page, rates }) => {
  rates.online = true;
  await page.goto('/import');
  await chooseCsv(page, fixture('republic-europe.csv'));
  await page.getByRole('button', { name: 'Import 3 investments' }).click();
  await openTab(page, 'Insights');

  await expect(bars(page, 'years')).toHaveText(['Not known€1,566.003 investments']);
  for (const graph of ['industries', 'countries']) {
    await expect(bars(page, graph)).toHaveText(['Not set€1,674.00100% · 3 companies']);
  }
  await expect(bars(page, 'valuation-ages')).toHaveText([
    'Under 6 months€0.00No investments',
    '6 to 12 months€0.00No investments',
    '1 to 2 years€0.00No investments',
    '2 years or more€0.00No investments',
    'No valuation date€1,524.0091% · 2 investments',
    'No current value€150.009% · 1 investment',
  ]);
});

test('folds many companies to the best and worst, with long names whole', async ({ page }) => {
  const long = 'Extraordinarily Long Test Company Name For Wrapping Holdings International Limited';
  // Multiples of 0.10× to 3.00×. The best one has the long name.
  await importRows(
    page,
    Array.from({ length: 30 }, (_, index) => {
      const number = index + 1;
      const name = number === 30 ? long : `Test Company ${number}`;
      return `Crowdcube,${name},,,2024-01-01,EUR,100,${number * 10},active`;
    }),
  );
  await openTab(page, 'Insights');

  const multiples = bars(page, 'multiples');
  await expect(multiples).toHaveCount(10);
  await expect(multiples.first()).toContainText(`${long}3.00×`);
  await expect(multiples.nth(4)).toContainText('Test Company 262.60×');
  await expect(multiples.nth(5)).toContainText('Test Company 50.50×');
  await expect(multiples.last()).toContainText('Test Company 10.10×');

  const name = multiples.first().getByText(long);
  const value = await multiples.first().getByText('3.00×').boundingBox();
  const box = await name.boundingBox();
  expect(box!.height).toBeGreaterThan(30); // more than one line
  expect(box!.x + box!.width).toBeLessThanOrEqual(value!.x);
  expect(value!.x + value!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(await name.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);

  await page.getByRole('button', { name: 'Show all 30 companies' }).click();
  await expect(multiples).toHaveCount(30);
  await page.getByRole('button', { name: 'Show only the best and worst' }).click();
  await expect(multiples).toHaveCount(10);
});

for (const [scheme, background, bar] of [
  ['light', 'rgb(255, 255, 255)', 'rgb(106, 76, 226)'],
  ['dark', 'rgb(25, 25, 25)', 'rgb(152, 135, 239)'],
] as const) {
  test(`graphs follow the ${scheme} setting and fit the screen`, async ({ page, rates }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await demoWithRates(page, rates);
    const heading = page.getByRole('heading', { name: 'Multiple per company' });
    await expect(heading).toBeVisible();
    await expect(bars(page, 'industries').first().getByTestId('bar-fill')).toHaveCSS(
      'background-color',
      bar,
    );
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
    const cutOff = await page
      .getByRole('tab', { name: 'Insights' })
      .getByText('Insights')
      .evaluate((element) => element.scrollHeight - element.clientHeight);
    expect(cutOff).toBeLessThanOrEqual(0);
  });
}
