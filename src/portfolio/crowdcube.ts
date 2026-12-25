/**
 * Reads the portfolio file that Crowdcube offers for download, by translating each of its rows into
 * the app's own columns. The import then checks them like any other row.
 */
import type { Column } from './columns';
import { STATUS_NAMES, words } from './names';
import { formatCsvNumber, parseNumber } from './numbers';
import type { Currency, Investment } from './types';

const SYMBOLS: Record<string, Currency> = { '€': 'EUR', '£': 'GBP', $: 'USD' };

/** What errors call a column, because the file doesn't have the app's names. */
export const CROWDCUBE_NAMES: Partial<Record<Column, string>> = {
  company: 'Company Name',
  date: 'Share Issue Date',
  amount_invested: 'Total Amount Invested',
  shares: 'Total Number of Shares',
  share_price: 'Share Price at Issue',
};

/** `names` is the header line, lower case with underscores. */
export function isCrowdcubeFile(names: readonly string[]): boolean {
  return ['company_name', 'total_amount_invested', 'share_issue_date'].every((name) =>
    names.includes(name),
  );
}

/** Crowdcube writes `1,234.56`. Anything else is passed on, for the usual error message. */
function plainNumber(text: string): string {
  const parsed = parseNumber(text, '.');
  return parsed.kind === 'number' ? formatCsvNumber(parsed.value) : text;
}

function money(text: string): { currency: Currency | undefined; amount: string } {
  // The share price is written as `="€0.250000"`, so that Excel keeps all its decimals.
  const value = text.replace(/^="(.*)"$/, '$1');
  const currency = SYMBOLS[value.charAt(0)];
  return { currency, amount: plainNumber(currency ? value.slice(1).trim() : value) };
}

export function readCrowdcubeRow(cell: (name: string) => string) {
  const read = (name: string) => (cell(name).toUpperCase() === 'N/A' ? '' : cell(name));
  const warnings: string[] = [];

  const invested = read('total_amount_invested');
  const { currency, amount } = money(invested);
  const problem = currency
    ? null
    : `Total Amount Invested must start with €, £ or $, such as €200.00. It is "${invested}".`;

  const price = money(read('share_price_at_issue'));
  const otherCurrency = price.currency !== undefined && price.currency !== currency;
  if (currency && otherCurrency) {
    warnings.push('The share price is in another currency than the amount, so it is left out.');
  }

  const companyStatus = read('company_status');
  let status = STATUS_NAMES[words(companyStatus)];
  if (!status) {
    status = 'active';
    if (words(companyStatus) !== 'trading') {
      const notes = read('company_status_notes');
      warnings.push(
        `Crowdcube calls this company "${companyStatus}"${notes ? ` (${notes})` : ''}. ` +
          'It is imported as still held. If that is wrong, export from Settings, correct status ' +
          'and proceeds in that file, and import it.',
      );
    }
  }

  const shares = plainNumber(read('total_number_of_shares'));
  const values: Partial<Record<Column, string>> = {
    platform: 'Crowdcube',
    company: read('company_name'),
    // A round that is only SEIS has no date in the first column.
    date: read('share_issue_date') || read('seis_share_issue_date'),
    instrument: shares ? 'Equity' : '',
    currency: currency ?? '',
    amount_invested: amount,
    shares,
    share_price: otherCurrency ? '' : price.amount,
    status,
  };
  return { values, warnings, problem };
}

/**
 * The file has no industry, country, current value or proceeds, and its status is the company's, not
 * the investment's. A newer download must not erase what was filled in since.
 */
export function keepStored(incoming: Investment, stored: Investment): Investment {
  return {
    ...incoming,
    company: stored.company,
    industry: stored.industry,
    country: stored.country,
    instrument: stored.instrument || incoming.instrument,
    shares: incoming.shares ?? stored.shares,
    sharePrice: incoming.sharePrice ?? stored.sharePrice,
    currentValue: stored.currentValue,
    valuationDate: stored.valuationDate,
    status: incoming.status === 'active' ? stored.status : incoming.status,
    proceeds: stored.proceeds,
  };
}
