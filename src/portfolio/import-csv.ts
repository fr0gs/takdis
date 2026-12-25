import { COLUMNS, REQUIRED_COLUMNS, type Column } from './columns';
import { normalizeText } from './companies';
import { parseCsv, type CsvRow } from './csv';
import { parseDate } from './dates';
import { formatCsvNumber, parseNumber, type DecimalSeparator } from './numbers';
import {
  CURRENCIES,
  PLATFORM_LABELS,
  STATUSES,
  type Currency,
  type Investment,
  type Platform,
  type Status,
} from './types';

export interface CellError {
  column: Column | null;
  message: string;
}

export interface ValidRow {
  line: number;
  investment: Investment;
  warnings: string[];
}

export interface FailedRow {
  line: number;
  /** The company name, or whatever helps to recognise the row. */
  label: string;
  errors: CellError[];
}

export interface ParsedImport {
  /** Set when the file as a whole can't be read; there are no rows then. */
  fileError: string | null;
  notes: string[];
  valid: ValidRow[];
  failed: FailedRow[];
}

const PLATFORM_NAMES: Record<string, Platform> = {
  crowdcube: 'crowdcube',
  'republic europe': 'republic_europe',
  'republic europe/seedrs': 'republic_europe',
  'republic europe (seedrs)': 'republic_europe',
  republic: 'republic_europe',
  seedrs: 'republic_europe',
  wefunder: 'wefunder',
};

const STATUS_NAMES: Record<string, Status> = {
  '': 'active',
  active: 'active',
  'partially exited': 'partially_exited',
  'partial exit': 'partially_exited',
  exited: 'exited',
  exit: 'exited',
  'written off': 'written_off',
  'write off': 'written_off',
  failed: 'written_off',
};

const NUMBER_COLUMNS = [
  'amount_invested',
  'shares',
  'share_price',
  'current_value',
  'proceeds',
] as const satisfies readonly Column[];
type NumberColumn = (typeof NUMBER_COLUMNS)[number];

const failure = (fileError: string): ParsedImport => ({
  fileError,
  notes: [],
  valid: [],
  failed: [],
});

const words = (text: string) => normalizeText(text.replace(/[_-]+/g, ' '));
const list = (items: readonly string[]) => items.join(', ');

type Read = (column: Column) => string;

/**
 * Looks at every amount in the file for proof of the decimal separator, so that `1,234` in a file
 * that also has `99.50` can be read safely. Returns null without proof, or if the file has both.
 */
function findDecimalSeparator(rows: readonly CsvRow[], reader: (row: CsvRow) => Read) {
  const found = new Set<DecimalSeparator>();
  for (const row of rows) {
    const read = reader(row);
    for (const column of NUMBER_COLUMNS) {
      const parsed = parseNumber(read(column));
      if (parsed.kind === 'number' && parsed.decimal) found.add(parsed.decimal);
    }
  }
  return found.size === 1 ? [...found][0]! : null;
}

function parseRow(read: Read, decimal: DecimalSeparator | null, today: string) {
  const errors: CellError[] = [];
  const warnings: string[] = [];
  const fail = (column: Column, message: string) => {
    errors.push({ column, message });
  };

  const readNumber = (column: NumberColumn): number | null => {
    const text = read(column);
    if (text === '') return null;
    const parsed = parseNumber(text, decimal);
    if (parsed.kind === 'number') {
      if (parsed.value >= 0) return parsed.value;
      fail(column, `"${text}" is negative. Amounts must be 0 or more.`);
    } else if (parsed.kind === 'ambiguous') {
      const { asThousands, asDecimal } = parsed;
      fail(
        column,
        `"${text}" could mean ${asThousands} or ${asDecimal}. ` +
          `Write ${asThousands} or ${formatCsvNumber(asDecimal)}.`,
      );
    } else {
      const symbol = /[€$£a-z]/i.test(text) ? ' Leave out currency symbols and letters.' : '';
      fail(column, `"${text}" is not a number.${symbol}`);
    }
    return null;
  };

  const readDate = (column: 'date' | 'valuation_date'): string | null => {
    const text = read(column);
    if (text === '') return null;
    const parsed = parseDate(text);
    if (!parsed.ok) fail(column, parsed.reason);
    else if (parsed.value > today) fail(column, `"${text}" is in the future.`);
    else return parsed.value;
    return null;
  };

  for (const column of REQUIRED_COLUMNS) {
    if (read(column) === '') fail(column, 'This value is required.');
  }

  const platform = PLATFORM_NAMES[words(read('platform'))];
  if (!platform && read('platform')) {
    fail(
      'platform',
      `"${read('platform')}" is not a known platform. Use ${list(Object.values(PLATFORM_LABELS))}.`,
    );
  }

  const code = read('currency').toUpperCase();
  const currency = CURRENCIES.find((known): known is Currency => known === code);
  if (!currency && code) {
    fail('currency', `"${read('currency')}" is not supported. Use ${list(CURRENCIES)}.`);
  }

  const status = STATUS_NAMES[words(read('status'))];
  if (!status) {
    fail('status', `"${read('status')}" is not a known status. Use ${list(STATUSES)}.`);
  }

  const date = readDate('date');
  const valuationDate = readDate('valuation_date');
  const amountInvested = readNumber('amount_invested');
  const shares = readNumber('shares');
  const sharePrice = readNumber('share_price');
  const currentValue = readNumber('current_value');
  const proceeds = readNumber('proceeds');

  if (errors.length > 0 || !platform || !currency || !status || !date || amountInvested === null) {
    return { errors, warnings, facts: null };
  }

  if ((status === 'exited' || status === 'written_off') && currentValue) {
    warnings.push('No longer held, so its current value counts as 0. Put money received in proceeds.');
  }
  if (status === 'exited' && proceeds === null) {
    warnings.push('Exited without proceeds, so it counts as nothing received.');
  }
  if (shares && sharePrice && Math.abs(shares * sharePrice - amountInvested) > amountInvested * 0.1) {
    warnings.push('Shares × share price is not close to the amount invested. Check the three numbers.');
  }

  const facts: Omit<Investment, 'id'> = {
    platform,
    company: read('company').replace(/\s+/g, ' '),
    industry: read('industry'),
    country: read('country'),
    date,
    instrument: read('instrument'),
    currency,
    amountInvested,
    shares,
    sharePrice,
    currentValue,
    valuationDate,
    status,
    proceeds,
    isDemo: false,
  };
  return { errors, warnings, facts };
}

/**
 * An unquoted `1,234.56` in a comma-separated file splits into two cells, and would be read as an
 * amount of 1 with 234.56 shares. So a row with too many cells is refused. Excel leaves out empty
 * cells at the end of a row, so a short row is fine as long as nothing suggests such a split.
 */
function misaligned(row: CsvRow, names: readonly string[], read: Read): string | null {
  const count = row.cells.length;
  if (count === names.length) return null;
  if (count < names.length) {
    const follows = (column: Column) =>
      read(column) !== '' && names.indexOf(column) > names.indexOf('amount_invested');
    const provesAlignment = follows('status') || follows('valuation_date');
    const hasMoreAmounts = NUMBER_COLUMNS.some(follows);
    if (provesAlignment || !hasMoreAmounts) return null;
  }
  return (
    `This row has ${count} values but there are ${names.length} columns. ` +
    'Put quotes around text or amounts that contain the separator, like "1,234.56".'
  );
}

/**
 * Identifies a purchase by the facts that never change. Anything else (value, status, shares…) can
 * be corrected in the file and imported again, and updates the same investment.
 */
function purchaseKey(facts: Omit<Investment, 'id'>): string {
  const { platform, company, date, currency, amountInvested } = facts;
  return JSON.stringify([platform, normalizeText(company), date, currency, amountInvested]);
}

export function parseInvestmentsCsv(text: string, today: string): ParsedImport {
  if (text.includes('\ufffd') || text.includes('\0')) {
    return failure('This file is not UTF-8 text. In Excel, save it as "CSV UTF-8".');
  }
  const csv = parseCsv(text);
  if (!csv.ok) return failure(csv.error);

  const [header, ...rows] = csv.rows;
  if (!header) return failure('This file is empty.');

  const names = header.cells.map((name) => words(name).replaceAll(' ', '_'));
  const missing = REQUIRED_COLUMNS.filter((column) => !names.includes(column));
  if (missing.length > 0) {
    return failure(
      `The first line must name the columns. Missing: ${list(missing)}. ` +
        'Download the blank template to see them all.',
    );
  }
  const repeated = COLUMNS.filter((column) => names.indexOf(column) !== names.lastIndexOf(column));
  if (repeated.length > 0) return failure(`These columns appear twice: ${list(repeated)}.`);
  if (rows.length === 0) return failure('This file has column names but no investments.');

  const unknown = header.cells.filter(
    (cell, index) => cell !== '' && !COLUMNS.some((column) => column === names[index]),
  );
  const notes = unknown.length > 0 ? [`Ignored unknown columns: ${list(unknown)}.`] : [];

  const reader =
    (row: CsvRow): Read =>
    (column) =>
      row.cells[names.indexOf(column)] ?? '';
  const decimal = findDecimalSeparator(rows, reader);

  const valid: ValidRow[] = [];
  const failed: FailedRow[] = [];
  const seen = new Map<string, number[]>();

  for (const row of rows) {
    const read = reader(row);
    const label = read('company') || row.cells.find((cell) => cell !== '') || '';

    const problem = misaligned(row, names, read);
    if (problem) {
      failed.push({ line: row.line, label, errors: [{ column: null, message: problem }] });
      continue;
    }

    const { errors, warnings, facts } = parseRow(read, decimal, today);
    if (!facts) {
      failed.push({ line: row.line, label, errors });
      continue;
    }
    if (row.cells.length < names.length) {
      warnings.push('This row is shorter than the header; the missing values count as empty.');
    }

    // Two equal purchases on the same day are possible, so the second gets its own number. The
    // numbers follow the file, so importing it again gives the same ids.
    const key = purchaseKey(facts);
    const lines = seen.get(key) ?? [];
    if (lines.length > 0) {
      warnings.push(
        `Same purchase as line ${lines[0]}. It is imported as a second investment; ` +
          'delete one of the lines if that is a mistake.',
      );
    }
    seen.set(key, [...lines, row.line]);
    valid.push({
      line: row.line,
      investment: { id: `${key}#${lines.length + 1}`, ...facts },
      warnings,
    });
  }

  return { fileError: null, notes, valid, failed };
}
