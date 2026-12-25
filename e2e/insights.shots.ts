import { chooseCsv, expect, fixture, loadDemo, openTab, refreshRates, test } from './test';

// Pictures of the Insights tab for pull requests: `npm run screenshots`. Only invented data.
for (const scheme of ['light', 'dark'] as const) {
  test(`insights screenshots in ${scheme}`, async ({ page, rates }) => {
    // The ages of valuations depend on the day.
    await page.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'));
    const shot = async (name: string, graph?: string) => {
      await page.evaluate(() => document.fonts.ready);
      // The top of a graph to the top of the screen.
      if (graph) {
        await page.getByTestId(graph).evaluate((element) => element.scrollIntoView());
      }
      await page.waitForTimeout(500); // the screen transition
      await page.screenshot({ path: `screenshots/${name}-${scheme}.png` });
    };
    await page.emulateMedia({ colorScheme: scheme });
    await loadDemo(page);
    await openTab(page, 'Insights');
    await shot('insights-without-rates');

    rates.online = true;
    await refreshRates(page);
    await expect(page.getByText('Rates updated.')).toBeVisible();
    await openTab(page, 'Insights');
    await shot('insights');
    await shot('insights-years', 'years');
    await shot('insights-countries', 'countries');
    await shot('insights-valuation-ages', 'valuation-ages');

    // What a download from a platform looks like: no dates, industries or countries.
    await page.goto('/import');
    await chooseCsv(page, fixture('republic-europe.csv'));
    await page.getByRole('button', { name: 'Import 3 investments' }).click();
    await openTab(page, 'Insights');
    await shot('insights-download-years', 'years');
    await shot('insights-download-valuation-ages', 'valuation-ages');

    // Many companies, some with long names.
    const rows = Array.from({ length: 24 }, (_, index) => {
      const number = index + 1;
      const name =
        number % 12 === 0
          ? `Extraordinarily Long Invented Company Name For Testing Wrapping Holdings ${number}`
          : `Invented Test Company ${number}`;
      return `Crowdcube,${name},,,2024-01-01,Equity,EUR,1000,,,${number * 125},,active,`;
    });
    const header =
      'platform,company,industry,country,date,instrument,currency,amount_invested,shares,share_price,current_value,valuation_date,status,proceeds';
    await page.goto('/import');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Choose a CSV file' }).click();
    await (await chooser).setFiles({
      name: 'many.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from([header, ...rows].join('\n')),
    });
    await page.getByRole('button', { name: 'Import 24 investments' }).click();
    await openTab(page, 'Insights');
    await shot('insights-many-companies', 'multiples');
    await page.getByTestId('multiples').getByTestId('bar').last().scrollIntoViewIfNeeded();
    await shot('insights-many-companies-worst');
  });
}
