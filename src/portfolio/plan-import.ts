import { isSameWorth } from './history';
import { purchaseKey, type ValidRow } from './import-csv';
import { EDITABLE_FIELDS, type EditableField, type Investment } from './types';

export type ImportAction = 'add' | 'update' | 'unchanged';

export interface PlannedRow extends ValidRow {
  action: ImportAction;
  /** For updates: the fields that will change. */
  changes: (keyof Investment)[];
  /** Fields set by hand that stay as they are, although the file says something else. */
  kept: EditableField[];
  /** For updates: it is worth something else now, rather than that what is stored was wrong. */
  newValue: boolean;
}

type IsMatch = (stored: Investment, row: ValidRow) => boolean;

const dateByHand = (stored: Investment) => stored.edited.includes('date');

/** The facts with the date that the platform states, which a change by hand leaves alone. */
const statedFacts = (investment: Investment) =>
  purchaseKey({ ...investment, date: investment.downloadDate });

const isStatedBy = (stored: Investment, incoming: Investment) =>
  stored.id === incoming.id || statedFacts(stored) === statedFacts(incoming);

/**
 * From the surest match to the vaguest. A date changed by hand is still found by the one that the
 * platform states, and never adds the same investment twice.
 *
 * Republic Europe's download has no dates, so an unknown date there matches any date. Otherwise
 * filling one in, or downloading the file again, would add the same investment twice.
 */
const MATCHES: readonly IsMatch[] = [
  (stored, { investment }) => stored.id === investment.id && stored.date === investment.date,
  // A platform's download, after the date was changed by hand.
  (stored, { investment, merge }) =>
    merge !== undefined && dateByHand(stored) && isStatedBy(stored, investment),
  // The facts as they are now, as in an export made after a date was changed.
  (stored, { investment }) => purchaseKey(stored) === purchaseKey(investment),
  // The app's own file, when the date was changed, in the app or in the file.
  (stored, { investment }) =>
    (dateByHand(stored) || investment.date !== investment.downloadDate) &&
    isStatedBy(stored, investment),
  (stored, { investment }) =>
    investment.platform === 'republic_europe' &&
    (!stored.date || !investment.date) &&
    purchaseKey({ ...stored, date: '' }) === purchaseKey({ ...investment, date: '' }),
];

/** The stored investment that each row is about, in the order of the rows. */
function matchStored(stored: readonly Investment[], incoming: readonly ValidRow[]) {
  const free = new Map(stored.map((investment) => [investment.id, investment]));
  const matches: (Investment | undefined)[] = [];
  for (const isMatch of MATCHES) {
    incoming.forEach((row, index) => {
      if (matches[index]) return;
      const same = free.get(row.investment.id);
      const match =
        same && isMatch(same, row)
          ? same
          : [...free.values()].find((candidate) => isMatch(candidate, row));
      if (match) {
        matches[index] = match;
        free.delete(match.id);
      }
    });
  }
  return matches;
}

/**
 * What a stored investment becomes with a row about it.
 *
 * A platform's download never changes what was set by hand. The app's own file is the owner's
 * correction: what it fills in differently wins, and counts as set by hand from then on. An empty
 * cell there doesn't take away what was set by hand.
 */
function combine(row: ValidRow, current: Investment) {
  const fromFile = row.merge?.(current) ?? row.investment;
  const investment: Investment = {
    ...fromFile,
    id: current.id,
    // Only a download says what the platform states, and only when it has a date.
    downloadDate: (row.merge && row.investment.date) || current.downloadDate,
  };
  const byHand = (field: EditableField) => current.edited.includes(field);
  const corrects = (field: EditableField) => !row.merge && row.given.includes(field);
  const kept: EditableField[] = [];

  for (const field of EDITABLE_FIELDS) {
    // A valuation date belongs to its value: it stays with a value set by hand, and doesn't stay
    // for a new one. The value comes first in the list.
    const stays =
      field === 'valuationDate'
        ? investment.currentValue === current.currentValue &&
          (byHand('valuationDate') || byHand('currentValue'))
        : byHand(field);
    if (stays && !corrects(field) && investment[field] !== current[field]) {
      Object.assign(investment, { [field]: current[field] });
      kept.push(field);
    }
  }

  investment.edited = EDITABLE_FIELDS.filter(
    (field) =>
      byHand(field) ||
      row.investment.edited.includes(field) ||
      (corrects(field) && investment[field] !== current[field]),
  );
  return { investment, kept };
}

/** What the app keeps track of itself. It is only worth mentioning when nothing else changes. */
const BOOKKEEPING: readonly (keyof Investment)[] = ['downloadDate', 'edited'];

function changedFields(next: Investment, current: Investment): (keyof Investment)[] {
  const changes = (Object.keys(next) as (keyof Investment)[]).filter((field) =>
    field === 'edited'
      ? next.edited.join() !== current.edited.join()
      : next[field] !== current[field],
  );
  const visible = changes.filter((field) => !BOOKKEEPING.includes(field));
  return visible.length > 0 ? visible : changes;
}

/**
 * A download always has the latest from the platform. The app's own file can also be a correction,
 * so only a newer valuation date makes its value a new one.
 */
function isNewValue(row: ValidRow, next: Investment, current: Investment): boolean {
  if (row.merge) return !isSameWorth(next, current);
  if (next.valuationDate === null) return false;
  if (current.valuationDate === null) return next.currentValue !== current.currentValue;
  return next.valuationDate > current.valuationDate;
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
      return {
        ...row,
        investment: { ...row.investment, id },
        action: 'add',
        changes: [],
        kept: [],
        newValue: false,
      };
    }
    const { investment, kept } = combine(row, current);
    const changes = changedFields(investment, current);
    const action = changes.length > 0 ? 'update' : 'unchanged';
    const newValue = isNewValue(row, investment, current);
    return { ...row, investment, action, changes, kept, newValue };
  });
}
