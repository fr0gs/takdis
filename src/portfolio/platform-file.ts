/**
 * A portfolio file that a platform offers for download. Each of its rows is translated into the
 * app's own columns, and the import then checks it like any other row.
 */
import type { Column } from './columns';
import { formatCsvNumber, parseNumber } from './numbers';
import type { Investment } from './types';

export interface PlatformFile {
  /** `names` is the header line, lower case with underscores. */
  matches(names: readonly string[]): boolean;
  /** Shown above the preview. */
  note: string;
  /** What errors call a column, because the file doesn't have the app's names. */
  columnNames: Partial<Record<Column, string>>;
  readRow(cell: (name: string) => string): {
    values: Partial<Record<Column, string>>;
    warnings: string[];
    /** Why the row can't be read at all. */
    problem: string | null;
  };
  /** A newer download must not erase what was filled in since. */
  keepStored(incoming: Investment, stored: Investment): Investment;
}

/** The platforms write `1,234.56`. Anything else is passed on, for the usual error message. */
export function plainNumber(text: string): string {
  const parsed = parseNumber(text, '.');
  return parsed.kind === 'number' ? formatCsvNumber(parsed.value) : text;
}
