import type { ValidRow } from './import-csv';
import type { Investment } from './types';

export type ImportAction = 'add' | 'update' | 'unchanged';

export interface PlannedRow extends ValidRow {
  action: ImportAction;
  /** For updates: the fields that will change. */
  changes: (keyof Investment)[];
}

/** Compares a file with what is stored. Demo rows don't count: a real import replaces them. */
export function planImport(
  stored: readonly Investment[],
  incoming: readonly ValidRow[],
): PlannedRow[] {
  const byId = new Map(stored.filter((i) => !i.isDemo).map((i) => [i.id, i]));
  return incoming.map((row): PlannedRow => {
    const current = byId.get(row.investment.id);
    if (!current) return { ...row, action: 'add', changes: [] };
    const investment = row.merge?.(current) ?? row.investment;
    const fields = Object.keys(investment) as (keyof Investment)[];
    const changes = fields.filter((field) => investment[field] !== current[field]);
    return { ...row, investment, action: changes.length > 0 ? 'update' : 'unchanged', changes };
  });
}
