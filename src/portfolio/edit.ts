/** A change made by hand in the app, checked by the same rules as a row of a CSV file. */
import { COLUMNS, csvCell, EDITABLE_COLUMNS, type Column } from './columns';
import { parseRow } from './import-csv';
import { formatDate } from './format';
import { parseLink } from './links';
import { isHeld } from './totals';
import { EDITABLE_FIELDS, type EditableField, type Investment, type Status } from './types';

/** The text of each field, as typed. */
export type EditValues = Record<EditableField, string>;

export type EditResult =
  | { ok: true; investment: Investment; warnings: string[] }
  | { ok: false; errors: Partial<Record<EditableField, string>> };

/** What the form starts with: the text an export would have. */
export function editValues(investment: Investment): EditValues {
  return Object.fromEntries(
    EDITABLE_FIELDS.map((field) => [field, csvCell(investment, EDITABLE_COLUMNS[field])]),
  ) as EditValues;
}

const tooEarly = (date: string) =>
  `There is already a value from ${formatDate(date)}. Use that day or a later one.`;

/**
 * The investment with what was typed, and the fields that changed marked as set by hand. A field
 * that was not touched, or that was typed differently but means the same, is not marked.
 *
 * It corrects the last value in the history, which can't move to before the value that it followed.
 */
export function editInvestment(
  current: Investment,
  values: EditValues,
  today: string,
  previousValueFrom?: string,
): EditResult {
  const typed = new Map<Column, string>(
    EDITABLE_FIELDS.map((field) => [EDITABLE_COLUMNS[field], values[field].trim()]),
  );
  const cells = new Map(COLUMNS.map((column) => [column, csvCell(current, column)]));
  const read = (column: Column) => typed.get(column) ?? cells.get(column)!;
  const { errors, warnings, facts } = parseRow(read, null, today);

  if (!facts) {
    const byField = EDITABLE_FIELDS.flatMap((field) => {
      const error = errors.find((one) => one.column === EDITABLE_COLUMNS[field]);
      return error ? [[field, error.message]] : [];
    });
    return { ok: false, errors: Object.fromEntries(byField) };
  }

  const before = editValues(current);
  const changed = EDITABLE_FIELDS.filter(
    (field) => values[field] !== before[field] && facts[field] !== current[field],
  );
  const { valuationDate } = facts;
  if (
    changed.includes('valuationDate') &&
    valuationDate !== null &&
    previousValueFrom !== undefined &&
    valuationDate < previousValueFrom
  ) {
    return { ok: false, errors: { valuationDate: tooEarly(previousValueFrom) } };
  }
  const investment: Investment = {
    ...current,
    ...Object.fromEntries(changed.map((field) => [field, facts[field]])),
    edited: EDITABLE_FIELDS.filter(
      (field) => current.edited.includes(field) || changed.includes(field),
    ),
  };
  return { ok: true, investment, warnings };
}

export type NewValue = Pick<EditValues, 'currentValue' | 'valuationDate' | 'status' | 'proceeds'>;

/** The investment with a worth that changed, rather than one that was wrong. */
export function addValue(
  current: Investment,
  typed: NewValue,
  today: string,
  lastValueFrom?: string,
): EditResult {
  const held = isHeld({ status: typed.status as Status });
  const values = { ...editValues(current), ...typed, ...(held ? {} : { currentValue: '' }) };
  const result = editInvestment(current, values, today);
  const errors = result.ok ? {} : { ...result.errors };
  if (held && !values.currentValue.trim()) errors.currentValue = 'Enter the new value.';
  const date = result.ok ? result.investment.valuationDate : null;
  if (!values.valuationDate.trim()) errors.valuationDate = 'Enter the day that it is from.';
  else if (date !== null && lastValueFrom !== undefined && date < lastValueFrom) {
    errors.valuationDate = tooEarly(lastValueFrom);
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : result;
}

export type WebsiteResult = { ok: true; investments: Investment[] } | { ok: false; error: string };

/**
 * The website belongs to the company, so it is set on every one of its rounds. Returns only the
 * rounds that change.
 */
export function editWebsite(rounds: readonly Investment[], text: string): WebsiteResult {
  const parsed = parseLink(text);
  if (!parsed.ok) return { ok: false, error: parsed.reason };
  const investments = rounds
    .filter((round) => round.companyWebsite !== parsed.url)
    .map((round) => ({
      ...round,
      companyWebsite: parsed.url,
      edited: EDITABLE_FIELDS.filter(
        (field) => field === 'companyWebsite' || round.edited.includes(field),
      ),
    }));
  return { ok: true, investments };
}
