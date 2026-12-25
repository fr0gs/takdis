/**
 * A portfolio file that a platform offers for download. Each of its rows is translated into the
 * app's own columns, and the import then checks it like any other row.
 */
import type { Column } from './columns';
import { formatCsvNumber, parseNumber } from './numbers';
import type { Currency, Investment } from './types';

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

const SYMBOLS: Record<string, Currency> = { '€': 'EUR', '£': 'GBP', $: 'USD' };

/** Splits an amount like `£1,234.56`. The currency is undefined without a symbol in front. */
export function money(text: string): { currency: Currency | undefined; amount: string } {
  const currency = SYMBOLS[text.charAt(0)];
  return { currency, amount: plainNumber(currency ? text.slice(1).trim() : text) };
}

/** A file's new value replaces the stored one. The stored date belongs to the old value. */
export function newerValue(incoming: Investment, stored: Investment) {
  const same = incoming.currentValue === null || incoming.currentValue === stored.currentValue;
  return {
    currentValue: incoming.currentValue ?? stored.currentValue,
    valuationDate: same ? stored.valuationDate : null,
  };
}
