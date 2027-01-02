/**
 * What each investment was worth over time. The last entry is always what the investment says now.
 *
 * There are two ways to change it. A correction says that the last entry was wrong, and replaces it.
 * A new value says that the worth changed, and is added after it.
 */
import type { PlannedRow } from './plan-import';
import type { Investment } from './types';

/** What one investment was worth from this day on. */
export interface HistoryEntry extends Pick<Investment, 'currentValue' | 'status' | 'proceeds'> {
  /** The valuation date, or the day the app got the value when that isn't known. */
  date: string;
}

/** Oldest first, by the id of the investment. One without anything known has no entries. */
export type Histories = Readonly<Record<string, readonly HistoryEntry[]>>;

export interface Change {
  investment: Investment;
  /** The day a new value is from. Null for a correction. */
  newValueFrom: string | null;
}

export const correction = (investment: Investment): Change => ({ investment, newValueFrom: null });

const entry = ({ currentValue, status, proceeds }: Investment, date: string): HistoryEntry => ({
  date,
  currentValue,
  status,
  proceeds,
});

const isKnown = ({ currentValue, status, proceeds }: Investment) =>
  currentValue !== null || status !== 'active' || proceeds !== null;

export const isSameWorth = (
  a: Omit<HistoryEntry, 'date'>,
  b: Omit<HistoryEntry, 'date'>,
): boolean =>
  a.currentValue === b.currentValue && a.status === b.status && a.proceeds === b.proceeds;

const later = (a: string, b: string | undefined) => (b !== undefined && b > a ? b : a);

function nextHistory(
  history: readonly HistoryEntry[],
  before: Investment | undefined,
  { investment, newValueFrom }: Change,
  today: string,
): readonly HistoryEntry[] {
  const last = history.at(-1);
  if (!before || !last) {
    const date = newValueFrom ?? investment.valuationDate ?? today;
    return isKnown(investment) ? [entry(investment, date)] : [];
  }
  // Entries never go back in time, so that the last one is what the investment says now.
  if (newValueFrom !== null) {
    return [...history, entry(investment, later(newValueFrom, last.date))];
  }
  const { valuationDate } = investment;
  const sameDate = valuationDate === before.valuationDate;
  if (sameDate && isSameWorth(investment, last)) return history;
  const earlier = history.slice(0, -1);
  if (earlier.length === 0 && !isKnown(investment)) return [];
  const date = sameDate || valuationDate === null ? last.date : valuationDate;
  return [...earlier, entry(investment, later(date, earlier.at(-1)?.date))];
}

/** The whole history of every investment that changes. */
export function nextHistories(
  stored: readonly Investment[],
  histories: Histories,
  changes: readonly Change[],
  today: string,
): Histories {
  const before = new Map(stored.map((investment) => [investment.id, investment]));
  return Object.fromEntries(
    changes.map((change) => {
      const { id } = change.investment;
      return [id, nextHistory(histories[id] ?? [], before.get(id), change, today)];
    }),
  );
}

/** A download doesn't say when its values are from, so they count from the day of the import. */
export function importedChange(
  { investment, newValue, changes }: Pick<PlannedRow, 'investment' | 'newValue' | 'changes'>,
  today: string,
): Change {
  if (!newValue) return correction(investment);
  const stated = changes.includes('valuationDate') ? investment.valuationDate : null;
  return { investment, newValueFrom: stated ?? today };
}
