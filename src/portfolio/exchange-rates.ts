import { isForeign, type ExchangeRates, type ForeignCurrency, type Rates } from './types';

const CACHE_MS = 24 * 60 * 60 * 1000;

/** Rates are fetched at most once in 24 hours. A time in the future means the clock was changed. */
export function areRatesFresh({ fetchedAt }: ExchangeRates, now: number): boolean {
  return fetchedAt !== null && now >= fetchedAt && now - fetchedAt < CACHE_MS;
}

/** What the service answers, before the app has noted when it got it. */
export type FetchedRates = Omit<ExchangeRates, 'fetchedAt'>;

/**
 * Reads Frankfurter's answer to "what is one euro worth": a list of `{ date, quote, rate }`. The app
 * needs the opposite, what one pound or dollar is worth in euros. Returns null unless every foreign
 * currency has a usable rate, so a broken answer never replaces good saved rates.
 */
export function readExchangeRates(body: unknown): FetchedRates | null {
  if (!Array.isArray(body)) return null;
  const rates: Rates = {};
  let date = '';
  for (const item of body as unknown[]) {
    const { quote, rate, date: day } = (item ?? {}) as Record<string, unknown>;
    if (typeof quote !== 'string' || !isForeign(quote)) continue;
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) continue;
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    rates[quote] = 1 / rate;
    if (day > date) date = day;
  }
  const { GBP, USD } = rates;
  return GBP && USD ? { rates: { GBP, USD } satisfies Record<ForeignCurrency, number>, date } : null;
}
