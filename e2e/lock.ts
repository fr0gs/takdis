import type { Page } from '@playwright/test';

/** The web asks with a browser dialog instead of a fingerprint. */
export function answerLock(page: Page, accept: boolean): Promise<string> {
  return new Promise((done) =>
    page.once('dialog', async (dialog) => {
      await (accept ? dialog.accept() : dialog.dismiss());
      done(dialog.message());
    }),
  );
}

/** Hides the page, as another app on top does, and comes back later. Needs `page.clock`. */
export async function leaveFor(page: Page, time: number) {
  const setVisibility = (state: 'hidden' | 'visible') =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'visibilityState', { value, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await setVisibility('hidden');
  await page.clock.fastForward(time);
  await setVisibility('visible');
}
