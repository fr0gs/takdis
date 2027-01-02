import { answerLock, leaveFor } from './lock';
import { chooseCsv, expect, fixture, openTab, test } from './test';

test('locks after a minute away, keeps what was going on, and can be turned off', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await openTab(page, 'Settings');
  const toggle = page.getByRole('switch', { name: 'Fingerprint lock' });
  await expect(toggle).not.toBeChecked();

  let question = answerLock(page, false);
  await toggle.click();
  expect(await question).toBe('Turn on the fingerprint lock');
  await expect(toggle).not.toBeChecked();

  question = answerLock(page, true);
  await toggle.click();
  await question;
  await expect(toggle).toBeChecked();

  // The empty overview, which stays mounted under this tab, has the same button.
  await page.getByRole('button', { name: 'Import a CSV file' }).last().click();
  await chooseCsv(page, fixture('investments.csv'));
  await expect(page.getByTestId('import-summary')).toBeVisible();

  const locked = page.getByRole('heading', { name: 'Kogu is locked' });
  await leaveFor(page, 30_000);
  await expect(page.getByTestId('import-summary')).toBeVisible();
  await expect(locked).toBeHidden();

  question = answerLock(page, false);
  await leaveFor(page, 61_000);
  expect(await question).toBe('Unlock Kogu');
  await expect(locked).toBeVisible();

  question = answerLock(page, true);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await question;
  await expect(locked).toBeHidden();
  await expect(page.getByTestId('import-summary')).toBeVisible();

  await page.goBack();
  question = answerLock(page, true);
  await toggle.click();
  expect(await question).toBe('Turn off the fingerprint lock');
  await expect(toggle).not.toBeChecked();
  await leaveFor(page, 61_000);
  await expect(locked).toBeHidden();
});
