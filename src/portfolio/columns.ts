import { formatCsvNumber } from './numbers';
import { stringifyCsv } from './csv';
import { PLATFORM_LABELS, type EditableField, type Investment } from './types';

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
  'campaign_link',
  'company_website',
  'download_date',
  'hand_edited',
] as const;
export type Column = (typeof COLUMNS)[number];

export const REQUIRED_COLUMNS = [
  'platform',
  'company',
  'date',
  'currency',
  'amount_invested',
] as const satisfies readonly Column[];

/** The column of each field that can be changed by hand. */
export const EDITABLE_COLUMNS = {
  industry: 'industry',
  country: 'country',
  date: 'date',
  instrument: 'instrument',
  shares: 'shares',
  sharePrice: 'share_price',
  currentValue: 'current_value',
  valuationDate: 'valuation_date',
  status: 'status',
  proceeds: 'proceeds',
  campaignLink: 'campaign_link',
  companyWebsite: 'company_website',
} as const satisfies Record<EditableField, Column>;

/** In `download_date`: the download has no date. An empty cell means the same date as `date`. */
export const NO_DOWNLOAD_DATE = 'unknown';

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
  campaign_link: (i) => i.campaignLink,
  company_website: (i) => i.companyWebsite,
  download_date: (i) => i.downloadDate || NO_DOWNLOAD_DATE,
  hand_edited: (i) => i.edited.map((field) => EDITABLE_COLUMNS[field]).join(' '),
};

/** An investment as the text of one column, the way an export writes it. */
export function csvCell(investment: Investment, column: Column): string {
  return WRITERS[column](investment);
}

export function exportCsv(investments: readonly Investment[]): string {
  return stringifyCsv([
    COLUMNS,
    ...investments.map((investment) => COLUMNS.map((column) => csvCell(investment, column))),
  ]);
}

export function templateCsv(): string {
  return stringifyCsv([COLUMNS]);
}
