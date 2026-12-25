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

export interface PlatformShare extends Money {
  platform: Platform;
  companies: number;
}

export interface MoneyGroup extends Money {
  platforms: PlatformShare[];
}

export interface Summary {
  companies: number;
  /** One EUR group once every rate is known, otherwise one group per currency. */
  groups: MoneyGroup[];
  /** Currencies in the portfolio that still need a rate before EUR totals can be shown. */
  missingRates: ForeignCurrency[];
  /** Rounds still held that have no current value, so they count as what was paid for them. */
  valuedAtCost: number;
}

/** Exited and written off rounds are worth nothing any more; what they returned is `proceeds`. */
export function heldValue(investment: Investment): number {
  if (investment.status === 'exited' || investment.status === 'written_off') return 0;
  return investment.currentValue ?? investment.amountInvested;
}

export function isValuedAtCost(investment: Investment): boolean {
  const held = investment.status === 'active' || investment.status === 'partially_exited';
  return held && investment.currentValue === null;
}

export function missingRates(investments: readonly Investment[], rates: Rates): ForeignCurrency[] {
  return CURRENCIES.filter(
    (currency): currency is ForeignCurrency =>
      currency !== 'EUR' &&
      rates[currency] === undefined &&
      investments.some((investment) => investment.currency === currency),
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
 * Totals in EUR when `rates` is given, otherwise one total per currency. Decide once for the whole
 * portfolio with `eurRates`, so that every screen shows the same currency.
 */
export function totalMoney(investments: readonly Investment[], rates: Rates | null): Money[] {
  if (rates) {
    return [
      add('EUR', investments, (amount, from) => (from === 'EUR' ? amount : amount * rates[from]!)),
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

export function summarize(investments: readonly Investment[], rates: Rates): Summary {
  const usable = eurRates(investments, rates);
  const groups = totalMoney(investments, usable).map((total): MoneyGroup => {
    const inGroup = usable
      ? investments
      : investments.filter((investment) => investment.currency === total.currency);
    const platforms = PLATFORMS.flatMap((platform) => {
      const rounds = inGroup.filter((investment) => investment.platform === platform);
      return totalMoney(rounds, usable)
        .slice(0, rounds.length > 0 ? 1 : 0)
        .map((money) => ({ ...money, platform, companies: groupByCompany(rounds).length }));
    });
    return { ...total, platforms };
  });
  return {
    companies: groupByCompany(investments).length,
    groups: investments.length > 0 ? groups : [],
    missingRates: missingRates(investments, rates),
    valuedAtCost: investments.filter(isValuedAtCost).length,
  };
}

export function gain(money: Money): { amount: number; ratio: number | null } {
  const amount = round(money.value + money.proceeds - money.invested);
  return { amount, ratio: money.invested > 0 ? amount / money.invested : null };
}
