import { parseInvestmentsCsv } from './import-csv';
import { planImport } from './plan-import';

const TODAY = '2025-12-31';
const HEADER =
  'Company Name,Company Number,Company Status,Company Status Notes,Companies House,' +
  'Total Amount Invested,Crowdcube Investment Fee,Total EIS Allocated Amount,' +
  'Total SEIS Allocated Amount,EIS Unique Investment Reference,SEIS Unique Investment Reference,' +
  'Total Number of Shares,Share Price at Issue,Share Issue Date,SEIS Share Issue Date,' +
  'EIS Termination Date,SEIS Termination Date';

/** An invented row, quoted the way Crowdcube writes it. */
function row({
  company = 'PLATYPUS TEST FOUNDRY',
  status = 'Trading',
  notes = 'N/A',
  invested = '€150.00',
  shares = '600',
  price = '"=""€0.250000"""',
  date = '15/01/2025',
  seisDate = 'N/A',
} = {}) {
  return [
    company,
    '00000001',
    status,
    notes,
    'N/A',
    `"${invested}"`,
    '€3.00',
    'N/A',
    'N/A',
    'N/A',
    'N/A',
    `"${shares}"`,
    price,
    date,
    seisDate,
    'N/A',
    'N/A',
  ].join(',');
}

const parse = (...rows: string[]) => parseInvestmentsCsv([HEADER, ...rows].join('\r\n'), TODAY);
const only = (text: string) => parse(text).valid[0]!;

test('turns a Crowdcube row into an investment, without the fee', () => {
  const result = parse(row());
  expect(result.fileError).toBeNull();
  expect(result.failed).toEqual([]);
  expect(result.notes[0]).toContain('fee is not counted');
  expect(result.valid[0]?.warnings).toEqual([]);
  expect(result.valid[0]?.investment).toMatchObject({
    platform: 'crowdcube',
    company: 'PLATYPUS TEST FOUNDRY',
    date: '2025-01-15',
    instrument: 'Equity',
    currency: 'EUR',
    amountInvested: 150,
    shares: 600,
    sharePrice: 0.25,
    currentValue: null,
    status: 'active',
    proceeds: null,
    isDemo: false,
  });
});

test('reads thousands, pounds, and the date of a round that is only SEIS', () => {
  const { investment } = only(
    row({
      invested: '£1,000',
      shares: '1,250',
      price: '"=""£0.800000"""',
      date: 'N/A',
      seisDate: '03/06/2023',
    }),
  );
  expect(investment).toMatchObject({
    currency: 'GBP',
    amountInvested: 1000,
    shares: 1250,
    sharePrice: 0.8,
    date: '2023-06-03',
  });
});

test('warns about a status it does not know, and takes one it does', () => {
  const unknown = only(row({ status: 'In Liquidation', notes: 'Invented note' }));
  expect(unknown.investment.status).toBe('active');
  expect(unknown.warnings[0]).toContain('"In Liquidation" (Invented note)');
  expect(only(row({ status: 'Written off' })).investment.status).toBe('written_off');
});

test('leaves out a share price in another currency', () => {
  const planned = only(row({ price: '"=""£0.210000"""' }));
  expect(planned.investment.sharePrice).toBeNull();
  expect(planned.warnings[0]).toContain('another currency');
});

test('names Crowdcube’s columns in errors', () => {
  const noDate = parse(row({ date: 'N/A' })).failed[0]!;
  expect(noDate.label).toBe('PLATYPUS TEST FOUNDRY');
  expect(noDate.errors).toEqual([
    { column: 'Share Issue Date', message: 'This value is required.' },
  ]);
  const noSign = parse(row({ invested: '150.00' })).failed[0]!;
  expect(noSign.errors[0]?.message).toContain('must start with €, £ or $');
});

describe('a newer download', () => {
  const stored = only(row()).investment;

  test('changes nothing when nothing is new', () => {
    expect(planImport([stored], parse(row()).valid)[0]?.action).toBe('unchanged');
  });

  test('keeps what was filled in since', () => {
    const filled = {
      ...stored,
      company: 'Platypus Test Foundry',
      industry: 'Robotics',
      country: 'Spain',
      currentValue: 400,
      valuationDate: '2025-06-30',
      status: 'partially_exited' as const,
      proceeds: 50,
    };
    const [planned] = planImport([filled], parse(row()).valid);
    expect(planned?.action).toBe('unchanged');
    expect(planned?.investment).toEqual(filled);

    const [split] = planImport([filled], parse(row({ shares: '1,200' })).valid);
    expect(split?.changes).toEqual(['shares']);
    expect(split?.investment).toEqual({ ...filled, shares: 1200 });
  });
});
