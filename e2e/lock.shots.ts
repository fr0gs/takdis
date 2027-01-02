import { answerLock, leaveFor } from './lock';
import { expect, loadDemo, openTab, test } from './test';

for (const scheme of ['light', 'dark'] as const) {
  test(`lock screenshots in ${scheme}`, async ({ page }) => {
    await page.clock.install();
    await page.emulateMedia({ colorScheme: scheme });
    await loadDemo(page);
    await openTab(page, 'Settings');
    const toggle = page.getByRole('switch', { name: 'Fingerprint lock' });
    let question = answerLock(page, true);
    await toggle.click();
    await question;
    await expect(toggle).toBeChecked();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `screenshots/lock-settings-${scheme}.png` });
    question = answerLock(page, false);
    await leaveFor(page, 61_000);
    await question;
    await expect(page.getByText('Kogu is locked')).toBeVisible();
    await page.screenshot({ path: `screenshots/locked-${scheme}.png` });
  });
}
