import { parseDate, toIsoDate } from './dates';

test.each([
  ['2024-03-15', '2024-03-15'],
  ['2024-3-5', '2024-03-05'],
  ['15/03/2024', '2024-03-15'],
  ['5.3.2024', '2024-03-05'],
  ['15-03-2024', '2024-03-15'],
  ['29/02/2024', '2024-02-29'],
])('reads %s', (text, value) => {
  expect(parseDate(text)).toEqual({ ok: true, value });
});

test.each(['', 'yesterday', '2024-13-01', '29/02/2023', '31/04/2024', '15/03/24', '15/03-2024'])(
  'rejects "%s"',
  (text) => {
    expect(parseDate(text).ok).toBe(false);
  },
);

test('explains American dates', () => {
  const parsed = parseDate('03/15/2024');
  expect(parsed.ok ? '' : parsed.reason).toContain('month/day/year');
});

test('formats a local date', () => {
  expect(toIsoDate(new Date(2024, 0, 9, 23, 59))).toBe('2024-01-09');
});
