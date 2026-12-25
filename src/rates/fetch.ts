import { readExchangeRates, type FetchedRates } from '@/portfolio/exchange-rates';
import { FOREIGN_CURRENCIES } from '@/portfolio/types';

/**
 * Frankfurter (https://frankfurter.dev) is free and needs no key or account. The request only names
 * the currencies, so it says nothing about the investments.
 */
const URL = `https://api.frankfurter.dev/v2/rates?base=EUR&quotes=${FOREIGN_CURRENCIES.join(',')}`;
const TIMEOUT_MS = 10_000;

export async function fetchExchangeRates(): Promise<FetchedRates> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(URL, { signal: controller.signal });
    const rates = response.ok ? readExchangeRates(await response.json()) : null;
    if (rates) return rates;
  } catch {
    // Offline or too slow; the message below covers both.
  } finally {
    clearTimeout(timer);
  }
  throw new Error('Could not get exchange rates. Check the connection and try again.');
}
