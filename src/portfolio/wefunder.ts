/** Reads the portfolio file that Wefunder offers for download. */
import { STATUS_NAMES, words } from './names';
import { formatCsvNumber, parseNumber } from './numbers';
import { plainNumber, type PlatformFile } from './platform-file';
import type { Status } from './types';

interface Outcome {
  status: Status;
  /** The money received, or '' when the file doesn't say. */
  proceeds: string;
  warnings: string[];
}

/**
 * Wefunder's "Realized Returns" is a gain or a loss, not the money received: its total value is the
 * investment plus the unrealized and realized returns. So an investment that ended returned the
 * investment plus the realized return.
 */
function outcome(listed: Status, invested: number | null, realized: number): Outcome {
  const lostAll = invested !== null && invested > 0 && realized <= -invested;
  const status = lostAll && listed === 'active' ? 'written_off' : listed;
  const warnings: string[] = [];
  if (status !== listed) {
    warnings.push('Wefunder counts the whole amount as lost, so it is imported as written off.');
  }

  let proceeds = '';
  if (status === 'exited' || status === 'written_off') {
    if (realized !== 0 && invested !== null) {
      proceeds = formatCsvNumber(Math.max(0, Math.round((invested + realized) * 100) / 100));
    }
  } else if (realized > 0) {
    proceeds = formatCsvNumber(realized);
    warnings.push(
      `Wefunder shows a realized gain of ${realized.toFixed(2)} on an investment you still hold. ` +
        'It is imported as money received; check that against what was paid to you.',
    );
  } else if (realized < 0) {
    warnings.push(
      `Wefunder shows a realized loss of ${(-realized).toFixed(2)} on an investment you still ` +
        'hold. It is not stored; check the current value.',
    );
  }
  return { status, proceeds, warnings };
}

export const wefunder: PlatformFile = {
  matches: (names) =>
    ['company', 'date_invested', 'investment', 'unrealized_returns', 'realized_returns'].every(
      (name) => names.includes(name),
    ),

  note: 'Read as a Wefunder download. The file names no currency, so amounts are in US dollars.',

  columnNames: {
    company: 'Company',
    date: 'Date Invested',
    amount_invested: 'Investment',
    current_value: 'Current Value',
  },

  readRow(cell) {
    const warnings: string[] = [];
    const amount = plainNumber(cell('investment'));
    const invested = parseNumber(amount);

    const realizedText = cell('realized_returns');
    const realized = realizedText === '' ? null : parseNumber(realizedText, '.');
    const problem =
      realized && realized.kind !== 'number'
        ? `Realized Returns is "${realizedText}", which is not a number.`
        : null;

    let listed = STATUS_NAMES[words(cell('status'))];
    if (!listed) {
      listed = 'active';
      warnings.push(
        `Wefunder calls this investment "${cell('status')}". It is imported as still held. If ` +
          'that is wrong, export from Settings, correct status and proceeds in that file, and ' +
          'import it.',
      );
    }

    const result = outcome(
      listed,
      invested.kind === 'number' ? invested.value : null,
      realized?.kind === 'number' ? realized.value : 0,
    );
    const ended = result.status === 'exited' || result.status === 'written_off';
    return {
      values: {
        platform: 'Wefunder',
        company: cell('company'),
        date: cell('date_invested'),
        currency: 'USD',
        amount_invested: amount,
        current_value: ended ? '' : plainNumber(cell('current_value')),
        status: result.status,
        proceeds: result.proceeds,
      },
      warnings: [...warnings, ...result.warnings],
      problem,
    };
  },

  // The file has no industry, country, instrument or shares. It does have values and outcomes, so
  // those replace what is stored, except where it has nothing to say.
  keepStored: (incoming, stored) => ({
    ...incoming,
    company: stored.company,
    industry: stored.industry,
    country: stored.country,
    instrument: stored.instrument,
    shares: stored.shares,
    sharePrice: stored.sharePrice,
    currentValue: incoming.currentValue ?? stored.currentValue,
    // The date belongs to the value it was filled in with.
    valuationDate:
      incoming.currentValue === null || incoming.currentValue === stored.currentValue
        ? stored.valuationDate
        : null,
    status: incoming.status === 'active' ? stored.status : incoming.status,
    proceeds: incoming.proceeds ?? stored.proceeds,
  }),
};
