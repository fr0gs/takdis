import { demoInvestments } from './demo-data';
import { correction, nextHistories, type Histories, type HistoryEntry } from './history';
import { totalMoney } from './totals';
import type { Investment } from './types';
import { axisTicks, inPeriod, periodsOf, valueOverTime } from './value-over-time';

const TODAY = '2026-01-15';
const RATES = { GBP: 1.2, USD: 0.9 };
const base = demoInvestments().find(({ company }) => company === 'Casa Tejado Solar')!;
const round = (changes: Partial<Investment>): Investment => ({
  ...base,
  amountInvested: 100,
  currentValue: null,
  ...changes,
});
const value = (date: string, currentValue: number | null, more: Partial<HistoryEntry> = {}) => ({
  date,
  currentValue,
  status: 'active' as const,
  proceeds: null,
  ...more,
});
const points = (investments: Investment[], histories: Histories) =>
  valueOverTime(investments, histories, RATES, 'EUR', TODAY)[0]!.points.map(
    ({ date, invested, worth }) => [date, invested, worth],
  );

test('has no value before the first one, and then counts unvalued rounds as paid', () => {
  const a = round({ id: 'a', date: '2024-01-01' });
  const b = round({ id: 'b', date: '2024-02-01' });
  const histories = { a: [value('2024-06-01', 150)], b: [value('2025-01-01', 50)] };
  expect(points([a, b], histories)).toEqual([
    ['2024-01-01', 100, null],
    ['2024-02-01', 200, null],
    ['2024-06-01', 200, 250],
    ['2025-01-01', 200, 200],
    [TODAY, 200, 200],
  ]);
});

test('money received still counts after an exit, and a write-off is worth nothing', () => {
  const a = round({ id: 'a', date: '2024-01-01' });
  const exit = value('2025-01-01', 90, { status: 'exited', proceeds: 300 });
  const loss = value('2025-06-01', null, { status: 'written_off' });
  expect(points([a], { a: [value('2024-01-01', 90), exit, loss] })).toEqual([
    ['2024-01-01', 100, 90],
    ['2025-01-01', 100, 300],
    ['2025-06-01', 100, 0],
    [TODAY, 100, 0],
  ]);
});

test('the last of two values of one day counts, and one from before the purchase waits for it', () => {
  const a = round({ id: 'a', date: '2024-01-01' });
  expect(points([a], { a: [value('2023-01-01', 1), value('2023-01-01', 2)] })).toEqual([
    ['2023-01-01', 0, 0],
    ['2024-01-01', 100, 2],
    [TODAY, 100, 2],
  ].slice(1));
});

test('a round without a date counts from its first value, or else from the start', () => {
  const a = round({ id: 'a', date: '2024-01-01' });
  const b = round({ id: 'b', date: '' });
  const c = round({ id: 'c', date: '' });
  expect(points([a, b, c], { b: [value('2025-01-01', 100)] })).toEqual([
    ['2024-01-01', 200, null],
    ['2025-01-01', 300, 300],
    [TODAY, 300, 300],
  ]);
});

test('ends at the totals of today, in one currency or in each that was paid', () => {
  const demo = demoInvestments();
  const histories = nextHistories([], {}, demo.map(correction), TODAY);
  for (const rates of [RATES, null]) {
    const timelines = valueOverTime(demo, histories, rates, 'EUR', TODAY);
    const totals = totalMoney(demo, rates, 'EUR');
    expect(timelines.map(({ currency }) => currency)).toEqual(totals.map((m) => m.currency));
    timelines.forEach(({ points: all }, index) => {
      const { invested, value: held, proceeds } = totals[index]!;
      expect(all.at(-1)).toMatchObject({ date: TODAY, invested });
      expect(all.at(-1)!.worth).toBeCloseTo(held + proceeds, 2);
    });
  }
  expect(valueOverTime([], {}, RATES, 'EUR', TODAY)).toEqual([]);
});

test('a period starts with what was true on its first day', () => {
  const all = [
    { date: '2024-01-01', invested: 1, worth: null },
    { date: '2025-12-01', invested: 2, worth: 3 },
    { date: TODAY, invested: 2, worth: 3 },
  ];
  expect(periodsOf(all)).toEqual(['3_months', '1_year', 'all']);
  expect(periodsOf(all.slice(1))).toEqual(['all']);
  expect(inPeriod(all, '3_months')).toEqual([{ ...all[0], date: '2025-10-15' }, all[1], all[2]]);
  expect(inPeriod(all, 'all')).toEqual(all);
  // The end of May has no same day in February.
  const may = [{ ...all[0]! }, { ...all[1]!, date: '2026-05-31' }];
  expect(inPeriod(may, '3_months')[0]?.date).toBe('2026-02-28');
});

test.each([
  [[0, 2900], [0, 1000, 2000, 3000]],
  [[1200, 1536], [1200, 1400, 1600]],
  [[100], [0, 50, 100]],
  [[0], [0, 1]],
])('the scale for %j', (amounts, ticks) => {
  expect(axisTicks(amounts)).toEqual(ticks);
});
