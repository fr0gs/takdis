export type DecimalSeparator = '.' | ',';

export type ParsedNumber =
  /** `decimal` is set when the text itself proves which separator marks the decimals. */
  | { kind: 'number'; value: number; decimal: DecimalSeparator | null }
  /** Text like `1,234`: one thousand two hundred…, or one point two…? Only context can tell. */
  | { kind: 'ambiguous'; asThousands: number; asDecimal: number }
  | { kind: 'invalid' };

const INVALID: ParsedNumber = { kind: 'invalid' };
const SPACE_GROUPED = /^\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d+)?$/;

function isGrouped(text: string, separator: DecimalSeparator): boolean {
  const [first = '', ...rest] = text.split(separator);
  return /^\d{1,3}$/.test(first) && rest.length > 0 && rest.every((part) => /^\d{3}$/.test(part));
}

function otherSeparator(separator: DecimalSeparator): DecimalSeparator {
  return separator === '.' ? ',' : '.';
}

function removeAll(text: string, separator: DecimalSeparator): string {
  return text.split(separator).join('');
}

/**
 * Reads both `1.234,56` and `1,234.56`. Pass `decimal` when the rest of the file (or the field)
 * settles which separator marks the decimals; without it, `1,234` is reported as ambiguous
 * instead of being guessed, because a wrong guess is wrong by a factor of 1000.
 */
export function parseNumber(input: string, decimal: DecimalSeparator | null = null): ParsedNumber {
  let text = input.trim();
  const sign = text.startsWith('-') ? -1 : 1;
  if (sign === -1) text = text.slice(1);
  if (SPACE_GROUPED.test(text)) text = text.replace(/[ \u00a0\u202f]/g, '');
  if (!/^[\d.,]*\d$/.test(text) || text.length > 25) return INVALID;

  const number = (normalized: string, proof: DecimalSeparator | null): ParsedNumber => ({
    kind: 'number',
    value: sign * Number(normalized),
    decimal: proof,
  });

  const lastDot = text.lastIndexOf('.');
  const lastComma = text.lastIndexOf(',');

  if (lastDot !== -1 && lastComma !== -1) {
    const mark: DecimalSeparator = lastDot > lastComma ? '.' : ',';
    const thousands = otherSeparator(mark);
    const [whole = '', fraction = '', ...extra] = text.split(mark);
    if (extra.length > 0 || !isGrouped(whole, thousands)) return INVALID;
    return number(`${removeAll(whole, thousands)}.${fraction}`, mark);
  }

  if (lastDot === -1 && lastComma === -1) return number(text, null);

  const separator: DecimalSeparator = lastDot === -1 ? ',' : '.';
  const [whole = '', fraction = '', ...extra] = text.split(separator);

  if (extra.length > 0) {
    return isGrouped(text, separator)
      ? number(removeAll(text, separator), otherSeparator(separator))
      : INVALID;
  }

  const couldBeThousands = fraction.length === 3 && /^[1-9]\d{0,2}$/.test(whole);
  if (!couldBeThousands) return number(`${whole || '0'}.${fraction}`, separator);

  if (decimal === separator) return number(`${whole}.${fraction}`, null);
  if (decimal !== null) return number(whole + fraction, null);
  return {
    kind: 'ambiguous',
    asThousands: sign * Number(whole + fraction),
    asDecimal: sign * Number(`${whole}.${fraction}`),
  };
}

/** For a field that never needs thousands separators, such as an exchange rate. */
export function parseSmallDecimal(input: string): number | null {
  const separator: DecimalSeparator = input.includes(',') ? ',' : '.';
  const parsed = parseNumber(input, separator);
  return parsed.kind === 'number' ? parsed.value : null;
}

/** Writes a number so that `parseNumber` can always read it back without any context. */
export function formatCsvNumber(value: number): string {
  let text = String(value);
  if (text.includes('e')) text = value.toFixed(12).replace(/\.?0+$/, '');
  // Exactly three decimals would look like a thousands group, so `1.234` becomes `1.2340`.
  return /\.\d{3}$/.test(text) ? `${text}0` : text;
}
