import type { CompanyMatch } from './filters';
import { gain, isHeld, totalMoney } from './totals';
import type { Investment, Rates } from './types';

export const SORT_ORDERS = ['name', 'value', 'gain', 'date', 'valuation_age'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];
export const SORT_LABELS: Record<SortOrder, string> = {
  name: 'Name',
  value: 'Value',
  gain: 'Gain',
  date: 'Date',
  valuation_age: 'Valuation age',
};

/** The date of the newest round, '' when no round has one. */
export function lastInvested(rounds: readonly Investment[]): string {
  return rounds.reduce((latest, { date }) => (date > latest ? date : latest), '');
}

/** How old the value of a company is: as old as its oldest dated part. */
export type Valuation =
  | { kind: 'dated'; date: string }
  | { kind: 'undated' }
  | { kind: 'not_valued' }
  | { kind: 'nothing_held' };

export function oldestValuation(rounds: readonly Investment[]): Valuation {
  const held = rounds.filter(isHeld);
  if (held.length === 0) return { kind: 'nothing_held' };
  const valued = held.filter((round) => round.currentValue !== null);
  if (valued.length === 0) return { kind: 'not_valued' };
  const [oldest] = valued.flatMap((round) => round.valuationDate || []).sort();
  return oldest ? { kind: 'dated', date: oldest } : { kind: 'undated' };
}

/** Dated valuations come first, as on the Insights tab. */
const VALUATION_RANK: Record<Valuation['kind'], number> = {
  dated: 0,
  undated: 1,
  not_valued: 2,
  nothing_held: 3,
};

function valuationKey({ rounds }: CompanyMatch): string {
  const valuation = oldestValuation(rounds);
  return `${VALUATION_RANK[valuation.kind]}${valuation.kind === 'dated' ? valuation.date : ''}`;
}

/** Value and gain compare amounts of money. Without the rates, that only works within one currency. */
export function needsRates(
  order: SortOrder,
  matches: readonly CompanyMatch[],
  rates: Rates | null,
): boolean {
  if (rates || (order !== 'value' && order !== 'gain')) return false;
  return new Set(matches.flatMap(({ rounds }) => rounds.map((round) => round.currency))).size > 1;
}

/**
 * Largest value, biggest gain, newest investment or oldest valuation first, counting only the rounds
 * that each company is shown with. Equal ones stay in the order they came in, which is by name. So
 * does everything while `needsRates`.
 */
export function sortMatches(
  matches: readonly CompanyMatch[],
  order: SortOrder,
  rates: Rates | null,
): CompanyMatch[] {
  if (order === 'name' || needsRates(order, matches, rates)) return [...matches];
  if (order === 'date') {
    return [...matches].sort((a, b) => lastInvested(b.rounds).localeCompare(lastInvested(a.rounds)));
  }
  if (order === 'valuation_age') {
    return [...matches].sort((a, b) => valuationKey(a).localeCompare(valuationKey(b)));
  }
  const amount = ({ rounds }: CompanyMatch) => {
    const money = totalMoney(rounds, rates)[0]!;
    return order === 'value' ? money.value : gain(money).amount;
  };
  return [...matches].sort((a, b) => amount(b) - amount(a));
}
