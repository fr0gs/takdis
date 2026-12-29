/** The numbers behind the graphs on the Insights tab. */
import { groupByCompany, normalizeText, type Company } from './companies';
import { isHeld, isValuedAtCost, missingRates, totalMoney } from './totals';
import {
  CURRENCIES,
  PLATFORMS,
  type Currency,
  type ForeignCurrency,
  type Investment,
  type Platform,
  type Rates,
} from './types';

export interface CompanyMultiple {
  key: string;
  name: string;
  /** Value still held plus money received, divided by the amount invested. */
  multiple: number;
  invested: number;
  /** Value still held plus money received. */
  returned: number;
  rounds: number;
  /** Rounds still held that have no current value, so they count as what was paid. */
  valuedAtCost: number;
  /** Exited rounds without an amount received, so they count as nothing. */
  exitsWithoutProceeds: number;
}

export interface YearInvested {
  /** Null when the date is not known. */
  year: number | null;
  invested: number;
  investments: number;
}

export interface Allocation {
  /** Normalized text, '' for not set. */
  key: string;
  label: string;
  value: number;
  /** The part of everything still held, from 0 to 1. */
  share: number;
  companies: number;
}

/** The ages of a valuation, then the two ways of not having one. */
export const VALUATION_AGES = [
  'under_6_months',
  '6_to_12_months',
  '1_to_2_years',
  '2_years_or_more',
  'no_date',
  'no_value',
] as const;
export type ValuationAge = (typeof VALUATION_AGES)[number];

export interface AgeGroup {
  age: ValuationAge;
  value: number;
  share: number;
  investments: number;
}

/** How many industries get a colour of their own. More could not be told apart. */
export const INDUSTRY_COLORS = 8;

export interface IndustrySlice extends Allocation {
  /** Which colour it has, from 0. Null for "Not set", and for what is left after the last colour. */
  color: number | null;
}

export interface IndustrySplit {
  currency: Currency;
  value: number;
  /** Largest first, and not set last. Empty when nothing is held any more. */
  slices: IndustrySlice[];
}

export interface PlatformSlice {
  platform: Platform;
  /** What is still held. */
  value: number;
  /** The part of everything still held, from 0 to 1. */
  share: number;
  /** Also those with nothing still held, because the list of the platform has them too. */
  companies: number;
}

export interface PlatformValueSplit {
  currency: Currency;
  value: number;
  /** Largest first. */
  slices: PlatformSlice[];
}

export interface CurrencyInsights {
  /** Every amount here is in this currency. */
  currency: Currency;
  /** Best first. */
  multiples: CompanyMultiple[];
  /** Oldest first, with the years in between that had nothing, and the unknown dates last. */
  years: YearInvested[];
  /** Largest first, and not set last. Empty when nothing is held any more. */
  industries: Allocation[];
  countries: Allocation[];
  /** Every age, then the groups without one that have investments. Empty when nothing is held. */
  valuationAges: AgeGroup[];
}

export interface Insights {
  /** One set of graphs in the chosen currency, or one per currency while a rate for that is missing. */
  views: CurrencyInsights[];
  missingRates: ForeignCurrency[];
  valuedAtCost: number;
}

type Sum = (rounds: readonly Investment[]) => { invested: number; value: number; proceeds: number };

const sumIn =
  (rates: Rates | null, currency: Currency): Sum =>
  (items) =>
    totalMoney(items, rates, currency)[0] ?? { invested: 0, value: 0, proceeds: 0 };

/** Only the rounds that were paid in this currency. */
function paidIn(companies: readonly Company[], currency: Currency): Company[] {
  return companies.flatMap((company) => {
    const rounds = company.rounds.filter((round) => round.currency === currency);
    return rounds.length > 0 ? [{ ...company, rounds }] : [];
  });
}

const cents = (amount: number) => Math.round(amount * 100) / 100;

function multiples(companies: readonly Company[], sum: Sum): CompanyMultiple[] {
  return companies
    .flatMap(({ key, name, rounds }): CompanyMultiple[] => {
      const { invested, value, proceeds } = sum(rounds);
      if (invested <= 0) return []; // nothing paid, so there is no multiple
      const returned = cents(value + proceeds);
      return [
        {
          key,
          name,
          multiple: returned / invested,
          invested,
          returned,
          rounds: rounds.length,
          valuedAtCost: rounds.filter(isValuedAtCost).length,
          exitsWithoutProceeds: rounds.filter(
            (round) => round.status === 'exited' && round.proceeds === null,
          ).length,
        },
      ];
    })
    .sort(
      // Between equal multiples, the most money gained comes first and the most lost comes last.
      (a, b) =>
        b.multiple - a.multiple ||
        b.returned - b.invested - (a.returned - a.invested) ||
        a.key.localeCompare(b.key),
    );
}

function yearsInvested(investments: readonly Investment[], sum: Sum): YearInvested[] {
  const byYear = new Map<number | null, Investment[]>();
  for (const investment of investments) {
    const year = investment.date ? Number(investment.date.slice(0, 4)) : null;
    byYear.set(year, [...(byYear.get(year) ?? []), investment]);
  }
  const known = [...byYear.keys()].filter((year) => year !== null);
  const first = Math.min(...known);
  const years: (number | null)[] =
    known.length > 0
      ? Array.from({ length: Math.max(...known) - first + 1 }, (_, index) => first + index)
      : [];
  if (byYear.has(null)) years.push(null);
  return years.map((year) => {
    const rounds = byYear.get(year) ?? [];
    return { year, invested: sum(rounds).invested, investments: rounds.length };
  });
}

/** By current value. A company's industry and country are the ones the rest of the app shows. */
function allocation(
  companies: readonly Company[],
  read: (company: Company) => string,
  sum: Sum,
): Allocation[] {
  const groups = new Map<string, { label: string; rounds: Investment[]; companies: number }>();
  for (const company of companies) {
    if (sum(company.rounds).value <= 0) continue;
    const key = normalizeText(read(company));
    const group = groups.get(key) ?? {
      label: key === '' ? 'Not set' : read(company).trim(),
      rounds: [],
      companies: 0,
    };
    group.rounds.push(...company.rounds);
    group.companies += 1;
    groups.set(key, group);
  }
  const values = [...groups].map(([key, { label, rounds, companies }]) => ({
    key,
    label,
    value: sum(rounds).value,
    companies,
  }));
  const whole = values.reduce((total, { value }) => total + value, 0);
  return values
    .map((group) => ({ ...group, share: group.value / whole }))
    .sort(
      (a, b) =>
        Number(a.key === '') - Number(b.key === '') ||
        b.value - a.value ||
        a.key.localeCompare(b.key),
    );
}

/** Calendar months that have passed completely, between two `YYYY-MM-DD` dates. */
export function fullMonths(from: string, to: string): number {
  const [fromYear, fromMonth, fromDay] = from.split('-').map(Number);
  const [toYear, toMonth, toDay] = to.split('-').map(Number);
  return (toYear! - fromYear!) * 12 + (toMonth! - fromMonth!) - (toDay! < fromDay! ? 1 : 0);
}

export function valuationAge(
  { currentValue, valuationDate }: Investment,
  today: string,
): ValuationAge {
  if (currentValue === null) return 'no_value';
  if (!valuationDate) return 'no_date';
  const months = fullMonths(valuationDate, today);
  if (months < 6) return 'under_6_months';
  if (months < 12) return '6_to_12_months';
  return months < 24 ? '1_to_2_years' : '2_years_or_more';
}

function valuationAges(
  investments: readonly Investment[],
  today: string,
  sum: Sum,
): AgeGroup[] {
  const held = investments.filter(isHeld);
  if (held.length === 0) return [];
  const groups = VALUATION_AGES.map((age) => {
    const rounds = held.filter((investment) => valuationAge(investment, today) === age);
    return { age, value: sum(rounds).value, investments: rounds.length };
  }).filter(({ age, investments }) => investments > 0 || (age !== 'no_date' && age !== 'no_value'));
  const whole = groups.reduce((total, { value }) => total + value, 0);
  return groups.map((group) => ({ ...group, share: whole > 0 ? group.value / whole : 0 }));
}

/**
 * Everything the graphs show. The currency works as on the overview: all in the chosen one, or one
 * set of graphs per currency that was paid while a rate is missing. So no graph mixes currencies.
 */
export function buildInsights(
  investments: readonly Investment[],
  rates: Rates,
  currency: Currency,
  today: string,
): Insights {
  const missing = missingRates(investments, rates, currency);
  const usable = missing.length === 0 ? rates : null;
  const companies = groupByCompany(investments);
  const paid = CURRENCIES.filter((code) => investments.some((i) => i.currency === code));
  const shown = usable && investments.length > 0 ? [currency] : paid;

  const views = shown.map((code): CurrencyInsights => {
    // Without rates, a graph only has what was paid in its own currency.
    const within = usable ? companies : paidIn(companies, code);
    const rounds = within.flatMap((company) => company.rounds);
    const sum = sumIn(usable, code);
    return {
      currency: code,
      multiples: multiples(within, sum),
      years: yearsInvested(rounds, sum),
      industries: allocation(within, (company) => company.industry, sum),
      countries: allocation(within, (company) => company.country, sum),
      valuationAges: valuationAges(rounds, today, sum),
    };
  });

  return {
    views,
    missingRates: missing,
    valuedAtCost: investments.filter(isValuedAtCost).length,
  };
}

/**
 * The current value by industry of the companies that are shown: one split in EUR, or one per
 * currency without `rates`. An industry keeps the colour it has in the whole portfolio, so that
 * filtering doesn't repaint it. Colours that are not in use go to the industries without one.
 */
export function splitByIndustry(
  shown: readonly Company[],
  portfolio: readonly Company[],
  rates: Rates | null,
): IndustrySplit[] {
  const split = (companies: readonly Company[]) => {
    const rounds = companies.flatMap((company) => company.rounds);
    const currencies = rates
      ? (['EUR'] as const)
      : CURRENCIES.filter((code) => rounds.some((round) => round.currency === code));
    return currencies.map((currency) => ({
      currency,
      groups: allocation(
        rates ? companies : paidIn(companies, currency),
        (company) => company.industry,
        sumIn(rates, currency),
      ),
    }));
  };
  const keysOf = (splits: ReturnType<typeof split>) => [
    ...new Set(splits.flatMap(({ groups }) => groups.map(({ key }) => key)).filter(Boolean)),
  ];

  const splits = split(shown);
  const keys = keysOf(splits);
  const colors = new Map(
    keysOf(split(portfolio))
      .slice(0, INDUSTRY_COLORS)
      .map((key, index) => [key, index] as const)
      .filter(([key]) => keys.includes(key)),
  );
  const used = new Set(colors.values());
  const free = Array.from({ length: INDUSTRY_COLORS }, (_, index) => index).filter(
    (index) => !used.has(index),
  );
  for (const key of keys) {
    if (!colors.has(key) && free.length > 0) colors.set(key, free.shift()!);
  }

  return splits.map(({ currency, groups }) => ({
    currency,
    value: cents(groups.reduce((total, { value }) => total + value, 0)),
    slices: groups.map((group) => ({ ...group, color: colors.get(group.key) ?? null })),
  }));
}

/**
 * The current value by platform of the rounds that are shown: one split in EUR, or one per currency
 * without `rates`.
 */
export function splitByPlatform(
  shown: readonly Company[],
  rates: Rates | null,
): PlatformValueSplit[] {
  const currencies = rates
    ? (['EUR'] as const)
    : CURRENCIES.filter((code) => paidIn(shown, code).length > 0);
  return currencies.map((currency) => {
    const companies = rates ? shown : paidIn(shown, currency);
    const rounds = companies.flatMap((company) => company.rounds);
    const sum = sumIn(rates, currency);
    const groups = PLATFORMS.flatMap((platform) => {
      const own = rounds.filter((round) => round.platform === platform);
      if (own.length === 0) return [];
      return [{ platform, value: sum(own).value, companies: groupByCompany(own).length }];
    });
    const value = cents(groups.reduce((total, group) => total + group.value, 0));
    return {
      currency,
      value,
      slices: groups
        .map((group) => ({ ...group, share: value > 0 ? group.value / value : 0 }))
        .sort((a, b) => b.value - a.value),
    };
  });
}

/** A long list is folded to its two ends, unless that would only hide one or two. */
export function bestAndWorst<T>(items: readonly T[], count = 5) {
  if (items.length <= count * 2 + 2) return { best: [...items], hidden: 0, worst: [] as T[] };
  return {
    best: items.slice(0, count),
    hidden: items.length - count * 2,
    worst: items.slice(-count),
  };
}
