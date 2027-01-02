import { demoInvestments } from './demo-data';
import { addValue, editInvestment, editValues } from './edit';
import {
  correction,
  importedChange,
  nextHistories,
  type Change,
  type HistoryEntry,
} from './history';
import { parseInvestmentsCsv } from './import-csv';
import { planImport } from './plan-import';
import { exportCsv } from './columns';
import type { Investment } from './types';

const TODAY = '2026-03-01';
const stored: Investment = {
  ...demoInvestments().find(({ company }) => company === 'Casa Tejado Solar')!,
  isDemo: false,
};
const first: HistoryEntry = {
  date: '2025-09-30',
  currentValue: 1536,
  status: 'active',
  proceeds: null,
};

const next = (change: Change, history = [first], before: Investment[] = [stored]) =>
  nextHistories(before, { [stored.id]: history }, [change], TODAY)[stored.id];

test('starts with the value of a new investment, from its valuation date', () => {
  expect(next(correction(stored), [], [])).toEqual([first]);
});

test('counts a value without a date from today, and leaves out one that is not known', () => {
  expect(next(correction({ ...stored, valuationDate: null }), [], [])).toEqual([
    { ...first, date: TODAY },
  ]);
  expect(next(correction({ ...stored, currentValue: null }), [], [])).toEqual([]);
});

test('a correction replaces the last value, and a new value is added after it', () => {
  const changed = { ...stored, currentValue: 1600 };
  expect(next(correction(changed))).toEqual([{ ...first, currentValue: 1600 }]);
  expect(next({ investment: changed, newValueFrom: TODAY })).toEqual([
    first,
    { ...first, date: TODAY, currentValue: 1600 },
  ]);
});

test('a correction leaves the values before the last one alone', () => {
  const last = { ...first, date: '2026-01-01', currentValue: 2000 };
  const before = { ...stored, currentValue: 2000, valuationDate: '2026-01-01' };
  const after = { ...before, currentValue: 200, valuationDate: '2026-01-02' };
  expect(next(correction(after), [first, last], [before])).toEqual([
    first,
    { ...last, date: '2026-01-02', currentValue: 200 },
  ]);
});

test('a correction of anything else changes nothing in the history', () => {
  expect(next(correction({ ...stored, shares: 1 }))).toEqual([first]);
});

test('taking away the only value leaves no history', () => {
  expect(next(correction({ ...stored, currentValue: null, valuationDate: null }))).toEqual([]);
});

test('two values of the same day are both kept', () => {
  const changed = { ...stored, currentValue: 1 };
  expect(next({ investment: changed, newValueFrom: first.date })).toHaveLength(2);
});

describe('imports', () => {
  const importing = (text: string, before = stored) => {
    const [row] = planImport([before], parseInvestmentsCsv(text, TODAY).valid);
    return { row: row!, change: importedChange(row!, TODAY) };
  };

  test('a download with another value adds it from today', () => {
    const before: Investment = {
      ...stored,
      platform: 'wefunder',
      company: 'Otter Test',
      currency: 'USD',
      amountInvested: 100,
      date: '2023-11-05',
      downloadDate: '2023-11-05',
    };
    const file = (value: string, status = 'active') =>
      'Company,Status,Asset Type,Date Invested,Investment,Current Value,Multiple,Unrealized Returns,Realized Returns\n' +
      `Otter Test,${status},company,2023-11-05,100.00,${value},3.50,250.00,0.00\n`;
    expect(importing(file('350.00'), before).change.newValueFrom).toBe(TODAY);
    expect(importing(file('1536.00'), before).row.newValue).toBe(false);
  });

  test.each([
    ['a newer valuation date', { currentValue: 1700, valuationDate: '2026-02-01' }, '2026-02-01'],
    ['the same valuation date', { currentValue: 1700 }, null],
    ['an older valuation date', { currentValue: 900, valuationDate: '2024-01-01' }, null],
    ['another status only', { status: 'exited' as const, proceeds: 5 }, null],
  ])('the own file with %s', (_name, changes, from) => {
    const { row, change } = importing(exportCsv([{ ...stored, ...changes }]));
    expect(row.action).toBe('update');
    expect(change.newValueFrom).toBe(from);
  });
});

describe('by hand', () => {
  const typed = { currentValue: '1700', valuationDate: '2026-02-01', status: 'active', proceeds: '' };

  test('a new value is checked and marked as set by hand', () => {
    const result = addValue(stored, typed, TODAY, first.date);
    expect(result).toMatchObject({
      ok: true,
      investment: {
        currentValue: 1700,
        valuationDate: '2026-02-01',
        edited: ['currentValue', 'valuationDate'],
      },
    });
  });

  test('a new value needs a value and a day that is not before the last one', () => {
    const errors = (values: Partial<typeof typed>) => {
      const result = addValue(stored, { ...typed, ...values }, TODAY, first.date);
      return result.ok ? [] : Object.keys(result.errors);
    };
    expect(errors({ currentValue: ' ', valuationDate: '' })).toEqual([
      'currentValue',
      'valuationDate',
    ]);
    expect(errors({ valuationDate: '2025-09-29' })).toEqual(['valuationDate']);
    expect(errors({ valuationDate: '2027-01-01' })).toEqual(['valuationDate']);
    expect(errors({ valuationDate: first.date })).toEqual([]);
  });

  test('an exit needs no value', () => {
    const exit = { ...typed, currentValue: '', status: 'exited', proceeds: '2000' };
    expect(addValue(stored, exit, TODAY, first.date)).toMatchObject({
      ok: true,
      investment: { currentValue: null, status: 'exited', proceeds: 2000 },
    });
  });

  test('a correction can’t move a value to before the one it followed', () => {
    const edit = (changes: object) =>
      editInvestment(stored, { ...editValues(stored), ...changes }, TODAY, '2025-10-15').ok;
    expect(edit({ valuationDate: '2025-10-01' })).toBe(false);
    expect(edit({ valuationDate: '2025-10-15' })).toBe(true);
    expect(edit({ shares: '1' })).toBe(true);
  });
});
