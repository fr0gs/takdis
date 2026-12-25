import { COLUMNS, exportCsv, templateCsv } from './columns';
import { demoCsv, demoInvestments } from './demo-data';
import { parseInvestmentsCsv } from './import-csv';
import { planImport } from './plan-import';

const TODAY = '2025-12-31';
const parse = (text: string) => parseInvestmentsCsv(text, TODAY);

const HEADER = 'platform,company,date,currency,amount_invested,shares,share_price,current_value,status,proceeds';
const file = (...rows: string[]) => [HEADER, ...rows].join('\n');
const messages = (text: string) =>
  parse(text).failed.flatMap((row) => row.errors.map((error) => `${error.column}: ${error.message}`));

test('reads both number styles, each in its own file', () => {
  const english = parse(file('Crowdcube,Acme,2024-01-31,GBP,"1,234.56",,,"2,000",,'));
  const european = parse(
    'platform;company;date;currency;amount_invested;current_value\n' +
      'Seedrs;Acme;31/01/2024;EUR;1.234,56;2.000',
  );
  expect(english.valid[0]?.investment).toMatchObject({ amountInvested: 1234.56, currentValue: 2000 });
  expect(european.valid[0]?.investment).toMatchObject({
    platform: 'republic_europe',
    date: '2024-01-31',
    amountInvested: 1234.56,
    currentValue: 2000,
  });
});

test('asks instead of guessing when nothing in the file settles what 1,234 means', () => {
  expect(messages(file('Crowdcube,Acme,2024-01-31,GBP,"1,234",,,,,'))).toEqual([
    'amount_invested: "1,234" could mean 1234 or 1.234. Write 1234 or 1.2340.',
  ]);
});

test('reports every problem in a row, with its line, and still reads the good rows', () => {
  const result = parse(
    file(
      'Crowdcube,Good Co,2024-01-31,GBP,100,,,,,',
      'Kickstarter,Bad Co,2024-02-31,SEK,£100,-1,,,sleeping,',
      ',,,,,1,,,,',
    ),
  );
  expect(result.valid.map((row) => row.investment.company)).toEqual(['Good Co']);
  expect(result.failed).toHaveLength(2);
  expect(result.failed[0]).toMatchObject({ line: 3, label: 'Bad Co' });
  expect(result.failed[0]?.errors.map((error) => error.column).sort()).toEqual(
    ['amount_invested', 'currency', 'date', 'platform', 'shares', 'status'].sort(),
  );
  expect(result.failed[1]?.errors).toHaveLength(5);
});

test.each([
  'Crowdcube,Acme,2024-01-31,GBP,1,234.56,,,,,',
  'Crowdcube,Acme,2024-01-31,GBP,1,234.56',
  'Crowdcube,Acme,2024-01-31,GBP,1234,56,,',
])('refuses an amount that its comma split into two columns: %s', (row) => {
  expect(messages(file(row))[0]).toContain('Put quotes');
});

test.each([
  'Crowdcube,Acme,2024-01-31,GBP,500',
  'Crowdcube,Acme,2024-01-31,GBP,500,250,2,800,active',
])('accepts a row without its empty last cells, as Excel writes them: %s', (row) => {
  const [valid] = parse(file(row)).valid;
  expect(valid?.investment.amountInvested).toBe(500);
  expect(valid?.warnings[0]).toContain('shorter than the header');
});

test('ignores unknown columns, and refuses dates in the future', () => {
  const result = parse('platform,company,date,currency,amount_invested,notes\nWefunder,Acme,2024-01-01,USD,100,hi');
  expect(result.notes).toEqual(['Ignored unknown columns: notes.']);
  expect(result.valid).toHaveLength(1);
  expect(messages(file('Wefunder,Acme,2026-01-01,USD,100,,,,,'))[0]).toContain('in the future');
});

test.each([
  ['', 'empty'],
  ['company,date\nAcme,2024-01-01', 'Missing: platform, currency, amount_invested'],
  [templateCsv(), 'no investments'],
  [`${HEADER},date\n`, 'appear twice: date'],
  ['platform,company\nCrowdcube,Caf\ufffd', 'UTF-8'],
])('explains a file that cannot be used', (text, reason) => {
  expect(parse(text).fileError).toContain(reason);
});

test('the template has every column', () => {
  expect(templateCsv().trim()).toBe(COLUMNS.join(','));
});

test('an export can be imported again and changes nothing', () => {
  const stored = demoInvestments().map((investment) => ({ ...investment, isDemo: false }));
  const again = parse(demoCsv());
  expect(again.failed).toEqual([]);
  expect(again.valid.map((row) => row.investment)).toEqual(stored);
  expect(planImport(stored, again.valid).map((row) => row.action)).toEqual(
    stored.map(() => 'unchanged'),
  );
});

test('exports keep fractional shares exact', () => {
  const [investment] = demoInvestments();
  const text = exportCsv([{ ...investment!, shares: 1.234, sharePrice: 12.345 }]);
  expect(parse(text).valid[0]?.investment).toMatchObject({ shares: 1.234, sharePrice: 12.345 });
});

describe('importing again', () => {
  const row = 'Crowdcube,Acme,2024-01-31,GBP,100';
  const stored = parse(file(`${row},,,,,`)).valid.map((valid) => valid.investment);

  test('updates the same investment when its value or details change', () => {
    const next = parse(file('crowdcube,ACME ,31/01/2024,gbp,100.00,50,2,180,exited,150'));
    const [planned] = planImport(stored, next.valid);
    expect(planned?.action).toBe('update');
    expect(planned?.changes).toEqual(
      expect.arrayContaining(['currentValue', 'proceeds', 'shares', 'sharePrice', 'status']),
    );
  });

  test('keeps two equal purchases apart, and still matches them the next time', () => {
    const twice = parse(file(`${row},,,,,`, `${row},,,,,`));
    expect(twice.valid[1]?.warnings[0]).toContain('Same purchase as line 2');
    expect(planImport(stored, twice.valid).map((r) => r.action)).toEqual(['unchanged', 'add']);
    const all = twice.valid.map((valid) => valid.investment);
    expect(planImport(all, twice.valid).map((r) => r.action)).toEqual(['unchanged', 'unchanged']);
  });

  test('ignores demo rows, because a real import replaces them', () => {
    const demo = stored.map((investment) => ({ ...investment, isDemo: true }));
    const same = parse(file(`${row},,,,,`));
    expect(planImport(demo, same.valid).map((r) => r.action)).toEqual(['add']);
  });
});
