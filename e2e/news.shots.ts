import { NEWS_ADDRESS, NEWS_SECRET, startNewsServer } from './news-server';
import { chooseCsv, expect, fixture, openTab, test } from './test';

// Pictures of the news: `npm run screenshots`. They only ever show invented data.
for (const scheme of ['light', 'dark'] as const) {
  test(`screenshots of the news in ${scheme}`, async ({ page, context }) => {
    const { source, app, clock } = await startNewsServer(context);
    const shot = async (name: string) => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500); // the screen transition
      await page.screenshot({ path: `screenshots/${name}-${scheme}.png` });
    };
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/import');
    await chooseCsv(page, fixture('wefunder.csv'));
    await page.getByRole('button', { name: 'Import 3 investments' }).click();
    await shot('news-1-button');
    await page.getByTestId('open-news').click();
    await expect(page.getByRole('button', { name: 'Open Settings' })).toBeVisible();
    await shot('news-2-no-server');
    await page.getByRole('button', { name: 'Open Settings' }).click();
    const address = page.getByLabel('Server address', { exact: true });
    await address.fill(NEWS_ADDRESS);
    await page.getByLabel('Shared secret', { exact: true }).fill('short');
    await page.getByRole('button', { name: 'Save news server' }).click();
    await address.scrollIntoViewIfNeeded();
    await shot('news-3-settings-form');
    await page.getByLabel('Shared secret', { exact: true }).fill(NEWS_SECRET);
    await page.getByRole('button', { name: 'Save news server' }).click();
    await page.getByRole('button', { name: 'Stop the news' }).scrollIntoViewIfNeeded();
    await shot('news-4-settings');
    await openTab(page, 'Investments');
    await page.getByTestId('open-news').click();
    await expect(page.getByTestId('article')).toHaveCount(6);
    await shot('news-5-feed');

    source.isDown = true;
    clock.now += 24 * 60 * 60 * 1000;
    await app.runDaily();
    await page.goBack();
    await openTab(page, 'Settings');
    await page.getByRole('button', { name: 'Import a CSV file' }).click();
    await chooseCsv(page, fixture('investments.csv'));
    await page.getByRole('button', { name: /^Import \d investments?$/ }).click();
    await page.getByTestId('open-news').click();
    await expect(page.getByText('Not searched yet')).toBeVisible();
    await shot('news-6-notices');
  });
}
