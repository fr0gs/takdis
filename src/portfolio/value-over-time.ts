/** The numbers behind the charts of money invested and its value over time. */
import type { Histories, HistoryEntry } from './history';
import { totalMoney } from './totals';
import { CURRENCIES, type Currency, type Investment, type Rates } from './types';

export interface TimelinePoint {
  date: string;
  invested: number;
  /** Value still held plus money received. Null before the first value that is known. */
  worth: number | null;
}

/** Each point counts until the next one. Oldest first, and the last one is today. */
export interface Timeline {
  currency: Currency;
  points: TimelinePoint[];
}

export const PERIODS = ['3_months', '1_year', 'all'] as const;
export type Period = (typeof PERIODS)[number];

const MONTHS: Record<Exclude<Period, 'all'>, number> = { '3_months': 3, '1_year': 12 };

interface Round {
  investment: Investment;
  history: readonly HistoryEntry[];
  from: string;
}

/** The round as it was on that day. Until its first value it counts as what was paid for it. */
function asOf({ investment, history }: Round, day: string): Investment {
  const entry = history.findLast(({ date }) => date <= day);
  const { currentValue, status, proceeds } = entry ?? {
    currentValue: null,
    status: 'active' as const,
    proceeds: null,
  };
  return { ...investment, currentValue, status, proceeds };
}

function timeline(
  investments: readonly Investment[],
  histories: Histories,
  rates: Rates | null,
  currency: Currency,
  today: string,
): Timeline {
  const withHistory = investments.map((investment) => ({
    investment,
    history: histories[investment.id] ?? [],
  }));
  const earliest = (dates: string[]) => dates.reduce((a, b) => (b < a ? b : a), today);
  const valued = withHistory.flatMap(({ history }) => history.slice(0, 1).map(({ date }) => date));
  const firstValue = valued.length > 0 ? earliest(valued) : null;
  const start = earliest([...valued, ...investments.map(({ date }) => date).filter(Boolean)]);
  const rounds: Round[] = withHistory.map(({ investment, history }) => ({
    investment,
    history,
    from: investment.date || history[0]?.date || start,
  }));

  const days = new Set([today]);
  for (const { from, history } of rounds) {
    days.add(from);
    // A value from before the purchase counts from the purchase.
    for (const { date } of history) if (date > from) days.add(date);
  }
  const points = [...days]
    .filter((day) => day <= today)
    .sort()
    .map((date): TimelinePoint => {
      const bought = rounds.filter(({ from }) => from <= date).map((round) => asOf(round, date));
      const [money] = totalMoney(bought, rates, currency);
      const { invested, value, proceeds } = money ?? { invested: 0, value: 0, proceeds: 0 };
      const isKnown = firstValue !== null && date >= firstValue;
      return { date, invested, worth: isKnown ? Math.round((value + proceeds) * 100) / 100 : null };
    });
  return { currency, points };
}

/**
 * One timeline in the chosen currency, or one per currency that was paid without `rates`. The same
 * rates count for every day, so that only the companies move the line and not the currencies.
 */
export function valueOverTime(
  investments: readonly Investment[],
  histories: Histories,
  rates: Rates | null,
  currency: Currency,
  today: string,
): Timeline[] {
  if (investments.length === 0) return [];
  if (rates) return [timeline(investments, histories, rates, currency, today)];
  return CURRENCIES.flatMap((code) => {
    const paid = investments.filter((investment) => investment.currency === code);
    return paid.length > 0 ? [timeline(paid, histories, null, code, today)] : [];
  });
}

/** The same day that many months earlier, or the last day of a month that is too short for it. */
function monthsBefore(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const last = new Date(Date.UTC(year!, month! - months, 0)).getUTCDate();
  return new Date(Date.UTC(year!, month! - 1 - months, Math.min(day!, last)))
    .toISOString()
    .slice(0, 10);
}

const startOf = (points: readonly TimelinePoint[], period: Exclude<Period, 'all'>) =>
  monthsBefore(points.at(-1)!.date, MONTHS[period]);

/** The periods that leave something out, and everything. */
export function periodsOf(points: readonly TimelinePoint[]): Period[] {
  return PERIODS.filter(
    (period) => period === 'all' || startOf(points, period) > points[0]!.date,
  );
}

/** What was true when the period starts is its first point. */
export function inPeriod(points: readonly TimelinePoint[], period: Period): TimelinePoint[] {
  if (period === 'all') return [...points];
  const start = startOf(points, period);
  const before = points.findLast(({ date }) => date <= start);
  const after = points.filter(({ date }) => date > start);
  return before ? [{ ...before, date: start }, ...after] : after;
}

/** Round numbers for the lines behind a chart, lowest first, around all the amounts. */
export function axisTicks(amounts: readonly number[]): number[] {
  const highest = Math.max(...amounts, 0);
  const lowest = Math.min(...amounts, highest);
  // Starts at 0, unless that would flatten the changes.
  const from = lowest > highest / 2 && lowest < highest ? lowest : 0;
  const rough = Math.max((highest - from) / 3, 1);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((size) => size * power).find((size) => size >= rough)!;
  const first = Math.floor(from / step);
  const last = Math.max(Math.ceil(highest / step), first + 1);
  return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
}
