import { exportCsv } from './columns';
import { parseInvestmentsCsv } from './import-csv';
import { planImport } from './plan-import';
import type { Investment } from './types';

const TODAY = '2025-12-31';
const HEADER = '"Business","Company Number","Investment made","Shares","Current price","State"';

/** An invented row, written the way Republic Europe writes it. */
function row({
  company = 'Kettle Test Lighthouse',
  invested = '£200.00',
  shares = '80',
  price = '£2.50',
  state = 'Active',
} = {}) {
  return [company, '00000000', invested, shares, price, state].map((cell) => `"${cell}"`).join(',');
}

// Republic Europe starts the file with a byte order mark.
const parse = (...rows: string[]) =>
  parseInvestmentsCsv(`\ufeff${[HEADER, ...rows].join('\n')}`, TODAY);
const only = (text: string) => parse(text).valid[0]!;

test('turns a Republic Europe row into an investment without a date', () => {
  const result = parse(row({ price: '£3.00' }));
  expect(result.fileError).toBeNull();
  expect(result.failed).toEqual([]);
  expect(result.notes).toEqual([expect.stringContaining('no investment dates')]);
  expect(result.valid[0]?.warnings).toEqual([]);
  expect(result.valid[0]?.investment).toMatchObject({
    platform: 'republic_europe',
    company: 'Kettle Test Lighthouse',
    date: '',
    currency: 'GBP',
    amountInvested: 200,
    shares: 80,
    sharePrice: null, // the file only has today's price
    currentValue: 240,
    status: 'active',
    proceeds: null,
    instrument: 'Equity',
    isDemo: false,
  });
});

test('reads euros and thousands', () => {
  const planned = only(row({ invested: '€1,500.00', shares: '1,000', price: '€1.75' }));
  expect(planned.investment).toMatchObject({
    currency: 'EUR',
    amountInvested: 1500,
    shares: 1000,
    currentValue: 1750,
  });
});

test('has no current value without a number of shares', () => {
  const planned = only(row({ shares: '-' }));
  expect(planned.investment).toMatchObject({ shares: null, currentValue: null, instrument: '' });
  expect(planned.warnings[0]).toContain('no number of shares');
});

test('has no current value when the price is in another currency', () => {
  const planned = only(row({ price: '€2.50' }));
  expect(planned.investment.currentValue).toBeNull();
  expect(planned.warnings[0]).toContain('not in the currency');
});

test('reads the state, and warns about one it does not know', () => {
  const exited = only(row({ state: 'Exited' }));
  expect(exited.investment).toMatchObject({ status: 'exited', currentValue: null });

  const unknown = only(row({ state: 'Pending' }));
  expect(unknown.investment.status).toBe('active');
  expect(unknown.warnings[0]).toContain('"Pending"');
});

test('names Republic Europe’s columns in errors', () => {
  const failed = parse(row({ invested: '200.00' })).failed[0]!;
  expect(failed.label).toBe('Kettle Test Lighthouse');
  expect(failed.errors[0]?.message).toContain('Investment made must start with');
});

test('only Republic Europe can be without a date', () => {
  const own = (platform: string) =>
    parseInvestmentsCsv(
      `platform,company,date,currency,amount_invested\n${platform},Kettle Test,,GBP,200`,
      TODAY,
    );
  expect(own('Seedrs').valid[0]?.investment.date).toBe('');
  expect(own('Crowdcube').failed[0]?.errors[0]?.column).toBe('date');
});

describe('importing again', () => {
  const stored = only(row()).investment;
  const dated: Investment = { ...stored, date: '2023-04-05' };
  /** The app's own file, as exported from Settings. */
  const exported = (...investments: Investment[]) =>
    parseInvestmentsCsv(exportCsv(investments), TODAY).valid;

  test('the same download changes nothing', () => {
    expect(planImport([stored], parse(row()).valid)[0]?.action).toBe('unchanged');
    expect(planImport([stored], exported(stored))[0]?.action).toBe('unchanged');
  });

  test('a date filled in afterwards updates the investment', () => {
    const [planned] = planImport([stored], exported(dated));
    expect(planned?.action).toBe('update');
    expect(planned?.changes).toEqual(['date']);
    expect(planned?.investment).toEqual({ ...dated, edited: ['date'] });
  });

  test('a download keeps the date that was filled in', () => {
    for (const rows of [parse(row()).valid, exported(dated)]) {
      const [planned] = planImport([dated], rows);
      expect(planned?.action).toBe('unchanged');
      expect(planned?.investment).toEqual(dated);
    }
  });

  test('a download finds an investment that was first typed in with its date', () => {
    const [typed] = exported(dated);
    const [planned] = planImport([typed!.investment], parse(row()).valid);
    expect(planned?.action).toBe('unchanged');
    expect(planned?.investment).toEqual(typed!.investment);
  });

  test('brings a new price', () => {
    const valued = { ...dated, valuationDate: '2025-06-30' };
    const [planned] = planImport([valued], parse(row({ price: '£4.00' })).valid);
    expect(planned?.changes).toEqual(['currentValue', 'valuationDate']);
    expect(planned?.investment).toEqual({ ...valued, currentValue: 320, valuationDate: null });
  });

  test('a second equal purchase is added next to the one that got a date', () => {
    const plan = planImport([dated], parse(row(), row()).valid);
    expect(plan.map((planned) => planned.action)).toEqual(['unchanged', 'add']);
    expect(plan[1]?.investment.id).not.toBe(dated.id);
  });

  test('a new purchase with a date never replaces the stored one it shares nothing with', () => {
    const later = { ...stored, date: '2024-06-07' };
    const plan = planImport([dated], exported(dated, later));
    expect(plan.map((planned) => planned.action)).toEqual(['unchanged', 'add']);
    expect(new Set(plan.map((planned) => planned.investment.id)).size).toBe(2);
  });

  test('an undated row does not take the place of the row with the stored date', () => {
    const other = { ...stored, date: '' };
    const plan = planImport([dated], exported(other, dated));
    expect(plan.map((planned) => planned.action)).toEqual(['add', 'unchanged']);
    expect(plan[1]?.investment).toEqual(dated);
    expect(plan[0]?.investment.id).not.toBe(dated.id);
  });
});
