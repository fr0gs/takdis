import { groupByCompany } from './companies';
import {
  CURRENCIES,
  PLATFORMS,
  type Currency,
  type ForeignCurrency,
  type Investment,
  type Platform,
  type Rates,
} from './types';

export interface Money {
  currency: Currency;
  invested: number;
  /** What is still held. Money already received is in `proceeds`. */
  value: number;
  proceeds: number;
}

export interface PlatformShare {
  platform: Platform;
  companies: number;
  /** One total per currency that was paid, never converted. */
  amounts: Money[];
  /** The part of the whole current value, from 0 to 1. Null when there is no single total. */
  share: number | null;
}

export interface Summary {
  companies: number;
  /** One total in the chosen currency, or one per currency while a rate for that is missing. */
  totals: Money[];
  platforms: PlatformShare[];
  /** Currencies that still need a rate before there can be one total in the chosen currency. */
  missingRates: ForeignCurrency[];
  /** Rounds still held that have no current value, so they count as what was paid for them. */
  valuedAtCost: number;
}

/** Exited and written off rounds are worth nothing any more; what they returned is `proceeds`. */
export function heldValue(investment: Investment): number {
  if (investment.status === 'exited' || investment.status === 'written_off') return 0;
  return investment.currentValue ?? investment.amountInvested;
}

/** All of it, or the part that was not sold. */
export function isHeld({ status }: Pick<Investment, 'status'>): boolean {
  return status === 'active' || status === 'partially_exited';
}

export function isValuedAtCost(investment: Investment): boolean {
  return isHeld(investment) && investment.currentValue === null;
}

/** Rates are in euros, so converting pounds to dollars needs both of them. */
export function missingRates(
  investments: readonly Investment[],
  rates: Rates,
  to: Currency = 'EUR',
): ForeignCurrency[] {
  const used = new Set([to, ...investments.map((investment) => investment.currency)]);
  if (used.size === 1) return []; // nothing to convert
  return CURRENCIES.filter(
    (currency): currency is ForeignCurrency =>
      currency !== 'EUR' && rates[currency] === undefined && used.has(currency),
  );
}

/** EUR, unless only another currency can show one total: pounds alone need no rate in GBP. */
export function defaultCurrency(investments: readonly Investment[], rates: Rates): Currency {
  return (
    CURRENCIES.find((currency) => missingRates(investments, rates, currency).length === 0) ?? 'EUR'
  );
}

function round(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function add(
  currency: Currency,
  investments: readonly Investment[],
  toCurrency: (amount: number, from: Currency) => number,
): Money {
  const sum = (read: (investment: Investment) => number) =>
    round(investments.reduce((total, i) => total + toCurrency(read(i), i.currency), 0));
  return {
    currency,
    invested: sum((i) => i.amountInvested),
    value: sum(heldValue),
    proceeds: sum((i) => i.proceeds ?? 0),
  };
}

/**
 * One total when `rates` is given, otherwise one per currency. Decide once for the whole portfolio,
 * with `eurRates` or `missingRates`, so that a screen never mixes the two.
 */
export function totalMoney(
  investments: readonly Investment[],
  rates: Rates | null,
  to: Currency = 'EUR',
): Money[] {
  if (rates) {
    const euros = (currency: Currency) => (currency === 'EUR' ? 1 : rates[currency]!);
    return [
      add(to, investments, (amount, from) =>
        from === to ? amount : (amount * euros(from)) / euros(to),
      ),
    ];
  }
  return CURRENCIES.map((currency) => investments.filter((i) => i.currency === currency))
    .filter((group) => group.length > 0)
    .map((group) => add(group[0]!.currency, group, (amount) => amount));
}

/** The rates to convert everything to EUR, or null while one of them is missing. */
export function eurRates(investments: readonly Investment[], rates: Rates): Rates | null {
  return missingRates(investments, rates).length === 0 ? rates : null;
}

export function summarize(
  investments: readonly Investment[],
  rates: Rates,
  currency: Currency,
): Summary {
  const missing = missingRates(investments, rates, currency);
  const usable = missing.length === 0 ? rates : null;
  const totals = investments.length > 0 ? totalMoney(investments, usable, currency) : [];
  const whole = totals.length === 1 ? totals[0]!.value : 0;
  const platforms = PLATFORMS.flatMap((platform): PlatformShare[] => {
    const rounds = investments.filter((investment) => investment.platform === platform);
    if (rounds.length === 0) return [];
    return [
      {
        platform,
        companies: groupByCompany(rounds).length,
        amounts: totalMoney(rounds, null),
        share: whole > 0 ? totalMoney(rounds, usable, currency)[0]!.value / whole : null,
      },
    ];
  });
  return {
    companies: groupByCompany(investments).length,
    totals,
    platforms,
    missingRates: missing,
    valuedAtCost: investments.filter(isValuedAtCost).length,
  };
}

export function gain(money: Money): { amount: number; ratio: number | null } {
  const amount = round(money.value + money.proceeds - money.invested);
  return { amount, ratio: money.invested > 0 ? amount / money.invested : null };
}
