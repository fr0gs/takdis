import { parseInvestmentsCsv } from './import-csv';
import { planImport } from './plan-import';

const TODAY = '2025-12-31';
const HEADER =
  'Company,Status,Asset Type,Date Invested,Investment,Current Value,Multiple,Unrealized Returns,' +
  'Realized Returns';

/** An invented row, written the way Wefunder writes it. */
function row({
  company = 'Accordion Test Orchard',
  status = 'active',
  date = '2025-03-12',
  invested = '100.00',
  value = '100.00',
  realized = '0.00',
} = {}) {
  return [company, status, 'company', date, invested, value, '1.00', '0.00', realized].join(',');
}

// Wefunder starts the file with a byte order mark.
const parse = (...rows: string[]) =>
  parseInvestmentsCsv(`\ufeff${[HEADER, ...rows].join('\n')}`, TODAY);
const only = (text: string) => parse(text).valid[0]!;

test('turns a Wefunder row into an investment in US dollars', () => {
  const result = parse(row({ value: '135.50' }));
  expect(result.fileError).toBeNull();
  expect(result.failed).toEqual([]);
  expect(result.notes).toEqual([expect.stringContaining('US dollars')]);
  expect(result.valid[0]?.warnings).toEqual([]);
  expect(result.valid[0]?.investment).toMatchObject({
    platform: 'wefunder',
    company: 'Accordion Test Orchard',
    date: '2025-03-12',
    currency: 'USD',
    amountInvested: 100,
    currentValue: 135.5,
    status: 'active',
    proceeds: null,
    instrument: '',
    isDemo: false,
  });
});

test('reads thousands, whether or not they are written', () => {
  const [plain, grouped] = parse(
    row({ invested: '1500.00' }),
    row({ invested: '"2,500.00"', value: '"3,000.00"' }),
  ).valid;
  expect(plain?.investment.amountInvested).toBe(1500);
  expect(grouped?.investment).toMatchObject({ amountInvested: 2500, currentValue: 3000 });
});

describe('realized returns are a gain or loss, not the money received', () => {
  test('an exit returned the investment plus the gain', () => {
    const planned = only(row({ status: 'exited', value: '0.00', realized: '150.25' }));
    expect(planned.investment).toMatchObject({ status: 'exited', proceeds: 250.25 });
    expect(planned.warnings).toEqual([]);
  });

  test('an exit at a loss returned the investment minus the loss', () => {
    const planned = only(row({ status: 'exited', realized: '-60.00' }));
    expect(planned.investment).toMatchObject({ status: 'exited', proceeds: 40 });
    expect(planned.warnings).toEqual([]);
  });

  test('a failed company returned nothing', () => {
    const planned = only(row({ status: 'failed', value: '0.00', realized: '-100.00' }));
    expect(planned.investment).toMatchObject({ status: 'written_off', proceeds: 0 });
  });

  test('losing everything is a write off, whatever the status says', () => {
    const planned = only(row({ value: '0.00', realized: '-100.00' }));
    expect(planned.investment).toMatchObject({ status: 'written_off', proceeds: 0 });
    expect(planned.warnings[0]).toContain('imported as written off');
  });

  test('a gain on an investment still held is money received, with a warning', () => {
    const planned = only(row({ realized: '30.00' }));
    expect(planned.investment).toMatchObject({ status: 'active', proceeds: 30, currentValue: 100 });
    expect(planned.warnings[0]).toContain('realized gain of 30.00');
  });

  test('part of a loss on an investment still held is only reported', () => {
    const planned = only(row({ realized: '-30.00' }));
    expect(planned.investment).toMatchObject({ status: 'active', proceeds: null });
    expect(planned.warnings[0]).toContain('realized loss of 30.00');
  });
});

test('warns about a status it does not know', () => {
  const planned = only(row({ status: 'pending' }));
  expect(planned.investment.status).toBe('active');
  expect(planned.warnings[0]).toContain('"pending"');
});

test('names Wefunder’s columns in errors', () => {
  const failed = parse(row({ date: '', invested: '$100' })).failed[0]!;
  expect(failed.label).toBe('Accordion Test Orchard');
  expect(failed.errors.map((error) => error.column)).toEqual(['Date Invested', 'Investment']);
  const unreadable = parse(row({ realized: 'soon' })).failed[0]!;
  expect(unreadable.errors[0]?.message).toContain('Realized Returns is "soon"');
});

describe('a newer download', () => {
  const stored = only(row()).investment;

  test('changes nothing when nothing is new', () => {
    expect(planImport([stored], parse(row()).valid)[0]?.action).toBe('unchanged');
  });

  test('brings the new value, and keeps what was filled in since', () => {
    const filled = {
      ...stored,
      company: 'Accordion Test Orchard Inc',
      industry: 'Food',
      country: 'United States',
      instrument: 'SAFE',
      shares: 20,
      sharePrice: 5,
      valuationDate: '2025-06-30',
      status: 'partially_exited' as const,
      proceeds: 10,
    };
    const sameCompany = { ...filled, company: 'ACCORDION TEST ORCHARD' };
    const [unchanged] = planImport([sameCompany], parse(row()).valid);
    expect(unchanged?.action).toBe('unchanged');
    expect(unchanged?.investment).toEqual(sameCompany);

    const [revalued] = planImport([sameCompany], parse(row({ value: '180.00' })).valid);
    expect(revalued?.changes).toEqual(['currentValue', 'valuationDate']);
    expect(revalued?.investment).toEqual({
      ...sameCompany,
      currentValue: 180,
      valuationDate: null, // it was the date of the old value
    });
  });

  test('brings an exit', () => {
    const [planned] = planImport(
      [stored],
      parse(row({ status: 'exited', value: '0.00', realized: '50.00' })).valid,
    );
    expect(planned?.action).toBe('update');
    expect(planned?.investment).toMatchObject({ status: 'exited', proceeds: 150 });
  });
});
