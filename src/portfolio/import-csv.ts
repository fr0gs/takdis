import {
  COLUMNS,
  EDITABLE_COLUMNS,
  NO_DOWNLOAD_DATE,
  REQUIRED_COLUMNS,
  type Column,
} from './columns';
import { normalizeText } from './companies';
import { crowdcube } from './crowdcube';
import { parseCsv, type CsvRow } from './csv';
import { parseDate } from './dates';
import { parseLink } from './links';
import { STATUS_NAMES, words } from './names';
import { formatCsvNumber, parseNumber, type DecimalSeparator } from './numbers';
import type { PlatformFile } from './platform-file';
import { republicEurope } from './republic-europe';
import {
  CURRENCIES,
  EDITABLE_FIELDS,
  PLATFORM_LABELS,
  STATUSES,
  type Currency,
  type EditableField,
  type Investment,
  type Platform,
} from './types';
import { wefunder } from './wefunder';

const PLATFORM_FILES: readonly PlatformFile[] = [crowdcube, republicEurope, wefunder];

export interface CellError {
  /** The column as the file knows it. */
  column: string | null;
  message: string;
}

export interface ValidRow {
  line: number;
  investment: Investment;
  warnings: string[];
  /** The fields that can be changed by hand and that the file has something in. */
  given: EditableField[];
  /** Set when the file knows less than the app, to combine the row with what is stored. */
  merge?: (stored: Investment) => Investment;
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

const list = (items: readonly string[]) => items.join(', ');

type Read = (column: Column) => string;

/** One row in the app's columns, whatever kind of file it came from. */
interface Translated {
  read: Read;
  /** Why the row can't be read at all. */
  problem: string | null;
  warnings: string[];
}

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

/** Checks one row in the app's columns. A change made by hand in the app goes through here too. */
export function parseRow(read: Read, decimal: DecimalSeparator | null, today: string) {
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

  const readDate = (column: 'date' | 'valuation_date' | 'download_date'): string | null => {
    const text = read(column);
    if (text === '') return null;
    const parsed = parseDate(text);
    if (!parsed.ok) fail(column, parsed.reason);
    else if (parsed.value > today) fail(column, `"${text}" is in the future.`);
    else return parsed.value;
    return null;
  };

  const readLink = (column: 'campaign_link' | 'company_website'): string => {
    const parsed = parseLink(read(column));
    if (parsed.ok) return parsed.url;
    fail(column, parsed.reason);
    return '';
  };

  const platform = PLATFORM_NAMES[words(read('platform'))];
  for (const column of REQUIRED_COLUMNS) {
    // Republic Europe's download has no dates, so a date can stay unknown there.
    const optional = column === 'date' && platform === 'republic_europe';
    if (read(column) === '' && !optional) fail(column, 'This value is required.');
  }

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

  /** The names of the columns that were set by hand, as the export lists them. */
  const readEdited = (): EditableField[] => {
    const names = read('hand_edited').toLowerCase().split(/[\s,;]+/).filter(Boolean);
    const known: readonly string[] = Object.values(EDITABLE_COLUMNS);
    const other = names.filter((name) => !known.includes(name));
    if (other.length > 0) {
      fail('hand_edited', `"${list(other)}" can't be changed by hand. Leave this column as exported.`);
    }
    return EDITABLE_FIELDS.filter((field) => names.includes(EDITABLE_COLUMNS[field]));
  };

  const date = read('date') === '' ? '' : readDate('date');
  // What a platform's download says, when the date has been changed since.
  const stated = read('download_date').toLowerCase();
  const downloadDate =
    stated === NO_DOWNLOAD_DATE ? '' : stated === '' ? date : readDate('download_date');
  const edited = readEdited();
  const valuationDate = readDate('valuation_date');
  const amountInvested = readNumber('amount_invested');
  const shares = readNumber('shares');
  const sharePrice = readNumber('share_price');
  const currentValue = readNumber('current_value');
  const proceeds = readNumber('proceeds');
  const campaignLink = readLink('campaign_link');
  const companyWebsite = readLink('company_website');

  if (
    errors.length > 0 ||
    !platform ||
    !currency ||
    !status ||
    date === null ||
    downloadDate === null ||
    amountInvested === null
  ) {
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
    campaignLink,
    companyWebsite,
    downloadDate,
    edited,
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
  return wrongCount(count, names.length);
}

function wrongCount(values: number, columns: number): string {
  return (
    `This row has ${values} values but there are ${columns} columns. ` +
    'Put quotes around text or amounts that contain the separator, like "1,234.56".'
  );
}

/**
 * Identifies a purchase by the facts that never change. Anything else (value, status, shares…) can
 * be corrected in the file and imported again, and updates the same investment.
 */
export function purchaseKey(facts: Omit<Investment, 'id'>): string {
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
  const platformFile = PLATFORM_FILES.find((file) => file.matches(names));
  const missing = platformFile ? [] : REQUIRED_COLUMNS.filter((column) => !names.includes(column));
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
  const notes: string[] = [];
  if (platformFile) {
    notes.push(platformFile.note);
  } else if (unknown.length > 0) {
    notes.push(`Ignored unknown columns: ${list(unknown)}.`);
  }

  const cellOf = (row: CsvRow) => (name: string) => row.cells[names.indexOf(name)] ?? '';
  const translate = (row: CsvRow): Translated => {
    if (!platformFile) {
      const read: Read = cellOf(row);
      return { read, problem: misaligned(row, names, read), warnings: [] };
    }
    const { values, warnings, problem } = platformFile.readRow(cellOf(row));
    const tooLong = row.cells.length > names.length;
    return {
      read: (column) => values[column] ?? '',
      problem: tooLong ? wrongCount(row.cells.length, names.length) : problem,
      warnings,
    };
  };
  // A platform's row is translated into numbers that need no proof.
  const decimal = platformFile ? null : findDecimalSeparator(rows, cellOf);

  const valid: ValidRow[] = [];
  const failed: FailedRow[] = [];
  const seen = new Map<string, number[]>();

  for (const row of rows) {
    const { read, problem, warnings: fileWarnings } = translate(row);
    const label = read('company') || row.cells.find((cell) => cell !== '') || '';

    if (problem) {
      failed.push({ line: row.line, label, errors: [{ column: null, message: problem }] });
      continue;
    }

    const { errors, warnings, facts } = parseRow(read, decimal, today);
    if (!facts) {
      const named = errors.map((error) => ({
        ...error,
        column: platformFile?.columnNames[error.column as Column] ?? error.column,
      }));
      failed.push({ line: row.line, label, errors: named });
      continue;
    }
    warnings.unshift(...fileWarnings);
    if (!platformFile && row.cells.length < names.length) {
      warnings.push('This row is shorter than the header; the missing values count as empty.');
    }

    // Two equal purchases on the same day are possible, so the second gets its own number. The
    // numbers follow the file, so importing it again gives the same ids.
    // The id is built from the date that the platform states, as a download builds it.
    const key = purchaseKey({ ...facts, date: facts.downloadDate });
    const lines = seen.get(key) ?? [];
    if (lines.length > 0) {
      warnings.push(
        `Same purchase as line ${lines[0]}. It is imported as a second investment; ` +
          'delete one of the lines if that is a mistake.',
      );
    }
    seen.set(key, [...lines, row.line]);
    const investment = { id: `${key}#${lines.length + 1}`, ...facts };
    valid.push({
      line: row.line,
      investment,
      warnings,
      given: EDITABLE_FIELDS.filter((field) => read(EDITABLE_COLUMNS[field]) !== ''),
      ...(platformFile && {
        merge: (stored: Investment) => platformFile.keepStored(investment, stored),
      }),
    });
  }

  return { fileError: null, notes, valid, failed };
}
