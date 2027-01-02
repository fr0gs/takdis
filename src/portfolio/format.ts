import type { Currency } from './types';

export function formatMoney(amount: number, currency: Currency): string {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
}

/** For the scale of a chart, where cents would only take up space. */
export function formatWholeMoney(amount: number, currency: Currency): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatSignedMoney(amount: number, currency: Currency): string {
  const sign = amount > 0 ? '+' : amount < 0 ? '−' : '';
  return sign + formatMoney(Math.abs(amount), currency);
}

export function formatSignedPercent(ratio: number): string {
  const text = new Intl.NumberFormat(undefined, {
    style: 'percent',
    maximumFractionDigits: 1,
  }).format(Math.abs(ratio));
  return (ratio > 0 ? '+' : ratio < 0 ? '−' : '') + text;
}

export function formatPercent(ratio: number): string {
  return new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 0 }).format(
    ratio,
  );
}

/** A part of a whole. A small part is not written as nothing. */
export function formatShare(ratio: number): string {
  return ratio > 0 && ratio < 0.005 ? `<${formatPercent(0.01)}` : formatPercent(ratio);
}

/** How many times the money came back: `1.25×`. */
export function formatMultiple(multiple: number): string {
  const digits = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  return `${new Intl.NumberFormat(undefined, digits).format(multiple)}×`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 }).format(value);
}

export function formatRate(rate: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(rate);
}

export function formatDate(iso: string): string {
  if (iso === '') return 'Date not known';
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`));
}

/** A moment, in the time zone of the phone. */
export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

/** `Oddly, Tidewell and 3 more`. */
export function formatList(items: readonly string[], max: number): string {
  const shown = items.slice(0, max);
  const rest = items.length - shown.length;
  return shown.join(', ') + (rest > 0 ? ` and ${rest} more` : '');
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
