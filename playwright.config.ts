import { defineConfig, devices } from '@playwright/test';

const CHROME_PATH = process.env.CHROME_PATH;

/** Tests the exported web page in `dist` with the Chrome that is already installed. */
export default defineConfig({
  testDir: 'e2e',
  testMatch: process.env.SCREENSHOTS ? '**/*.shots.ts' : '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  timeout: 30_000,
  use: {
    ...devices['Pixel 7'],
    ...(CHROME_PATH ? {} : { channel: 'chrome' }),
    launchOptions: CHROME_PATH ? { executablePath: CHROME_PATH } : {},
    locale: 'en-GB',
    timezoneId: 'Europe/Madrid',
    trace: 'retain-on-failure',
  },
});
