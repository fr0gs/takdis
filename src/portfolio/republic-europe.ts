/** Reads the portfolio file that Republic Europe (Seedrs) offers for download. */
import { STATUS_NAMES, words } from './names';
import { formatCsvNumber, parseNumber } from './numbers';
import { money, newerValue, plainNumber, type PlatformFile } from './platform-file';

function readRow(cell: (name: string) => string) {
  // A dash stands for "none".
  const read = (name: string) => (cell(name) === '-' ? '' : cell(name));
  const warnings: string[] = [];

  const invested = read('investment_made');
  const { currency, amount } = money(invested);
  const problem = currency
    ? null
    : `Investment made must start with €, £ or $, such as €200.00. It is "${invested}".`;

  let status = STATUS_NAMES[words(read('state'))];
  if (!status) {
    status = 'active';
    warnings.push(
      `Republic Europe calls this investment "${read('state')}". It is imported as still held. ` +
        'If that is wrong, export from Settings, correct status and proceeds in that file, and ' +
        'import it.',
    );
  }

  // The file has today's price of a share, not the price that was paid.
  const shares = plainNumber(read('shares'));
  const price = money(read('current_price'));
  const held = status === 'active' || status === 'partially_exited';
  const count = parseNumber(shares);
  const each = parseNumber(price.amount);
  let currentValue = '';
  if (held && count.kind === 'number' && each.kind === 'number') {
    if (price.currency === currency) {
      currentValue = formatCsvNumber(Math.round(count.value * each.value * 100) / 100);
    } else {
      warnings.push(
        'The current price is not in the currency of the amount, so there is no current value.',
      );
    }
  } else if (held && shares === '') {
    warnings.push(
      'Republic Europe gives no number of shares, so it counts as the amount paid until you fill ' +
        'in a current value.',
    );
  }

  return {
    values: {
      platform: 'Republic Europe',
      company: read('business'),
      instrument: shares ? 'Equity' : '',
      currency: currency ?? '',
      amount_invested: amount,
      shares,
      current_value: currentValue,
      status,
    },
    warnings,
    problem,
  };
}

export const republicEurope: PlatformFile = {
  matches: (names) =>
    ['business', 'investment_made', 'shares', 'current_price', 'state'].every((name) =>
      names.includes(name),
    ),

  note:
    'Read as a Republic Europe download. The file has no investment dates. The current value is ' +
    'the number of shares times the current price.',

  columnNames: {
    company: 'Business',
    amount_invested: 'Investment made',
    shares: 'Shares',
    current_value: 'Current price',
  },

  readRow,

  // The file has no date, industry, country or proceeds. It does have a state and prices, so those
  // replace what is stored, except where it has nothing to say.
  keepStored: (incoming, stored) => ({
    ...incoming,
    company: stored.company,
    industry: stored.industry,
    country: stored.country,
    campaignLink: stored.campaignLink,
    companyWebsite: stored.companyWebsite,
    date: stored.date,
    instrument: stored.instrument || incoming.instrument,
    shares: incoming.shares ?? stored.shares,
    sharePrice: stored.sharePrice,
    ...newerValue(incoming, stored),
    status: incoming.status === 'active' ? stored.status : incoming.status,
    proceeds: stored.proceeds,
  }),
};
