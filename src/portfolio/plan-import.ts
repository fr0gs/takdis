import { purchaseKey, type ValidRow } from './import-csv';
import type { Investment } from './types';

export type ImportAction = 'add' | 'update' | 'unchanged';

export interface PlannedRow extends ValidRow {
  action: ImportAction;
  /** For updates: the fields that will change. */
  changes: (keyof Investment)[];
}

type IsMatch = (stored: Investment, incoming: Investment) => boolean;

const samePurchase: IsMatch = (stored, incoming) =>
  incoming.platform === 'republic_europe' &&
  purchaseKey({ ...stored, date: '' }) === purchaseKey({ ...incoming, date: '' });

/**
 * From the surest match to the vaguest. The id is enough, except for Republic Europe: its download
 * has no dates, so an unknown date there matches any date. Otherwise filling one in, or downloading
 * the file again, would add the same investment twice.
 */
const MATCHES: readonly IsMatch[] = [
  (stored, incoming) => stored.id === incoming.id && stored.date === incoming.date,
  (stored, incoming) => samePurchase(stored, incoming) && stored.date === incoming.date,
  (stored, incoming) => samePurchase(stored, incoming) && (!stored.date || !incoming.date),
];

/** The stored investment that each row is about, in the order of the rows. */
function matchStored(stored: readonly Investment[], incoming: readonly ValidRow[]) {
  const free = new Map(stored.map((investment) => [investment.id, investment]));
  const matches: (Investment | undefined)[] = [];
  for (const isMatch of MATCHES) {
    incoming.forEach(({ investment }, index) => {
      if (matches[index]) return;
      const same = free.get(investment.id);
      const match =
        same && isMatch(same, investment)
          ? same
          : [...free.values()].find((candidate) => isMatch(candidate, investment));
      if (match) {
        matches[index] = match;
        free.delete(match.id);
      }
    });
  }
  return matches;
}

/** Compares a file with what is stored. Demo rows don't count: a real import replaces them. */
export function planImport(
  stored: readonly Investment[],
  incoming: readonly ValidRow[],
): PlannedRow[] {
  const real = stored.filter((i) => !i.isDemo);
  const taken = new Set(real.map((i) => i.id));
  const matches = matchStored(real, incoming);
  return incoming.map((row, index): PlannedRow => {
    const current = matches[index];
    if (!current) {
      // A stored investment that got its date later still has the id of an undated one.
      let { id } = row.investment;
      while (taken.has(id)) id += '+';
      return { ...row, investment: { ...row.investment, id }, action: 'add', changes: [] };
    }
    const investment = { ...(row.merge?.(current) ?? row.investment), id: current.id };
    const fields = Object.keys(investment) as (keyof Investment)[];
    const changes = fields.filter((field) => investment[field] !== current[field]);
    return { ...row, investment, action: changes.length > 0 ? 'update' : 'unchanged', changes };
  });
}
