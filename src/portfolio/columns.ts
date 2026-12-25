import { formatCsvNumber } from './numbers';
import { stringifyCsv } from './csv';
import { PLATFORM_LABELS, type Investment } from './types';

/** The CSV columns, in order. Import, export and the template all use this list. */
export const COLUMNS = [
  'platform',
  'company',
  'industry',
  'country',
  'date',
  'instrument',
  'currency',
  'amount_invested',
  'shares',
  'share_price',
  'current_value',
  'valuation_date',
  'status',
  'proceeds',
] as const;
export type Column = (typeof COLUMNS)[number];

export const REQUIRED_COLUMNS = [
  'platform',
  'company',
  'date',
  'currency',
  'amount_invested',
] as const satisfies readonly Column[];

const number = (value: number | null) => (value === null ? '' : formatCsvNumber(value));

const WRITERS: Record<Column, (investment: Investment) => string> = {
  platform: (i) => PLATFORM_LABELS[i.platform],
  company: (i) => i.company,
  industry: (i) => i.industry,
  country: (i) => i.country,
  date: (i) => i.date,
  instrument: (i) => i.instrument,
  currency: (i) => i.currency,
  amount_invested: (i) => number(i.amountInvested),
  shares: (i) => number(i.shares),
  share_price: (i) => number(i.sharePrice),
  current_value: (i) => number(i.currentValue),
  valuation_date: (i) => i.valuationDate ?? '',
  status: (i) => i.status,
  proceeds: (i) => number(i.proceeds),
};

export function exportCsv(investments: readonly Investment[]): string {
  return stringifyCsv([
    COLUMNS,
    ...investments.map((investment) => COLUMNS.map((column) => WRITERS[column](investment))),
  ]);
}

export function templateCsv(): string {
  return stringifyCsv([COLUMNS]);
}
