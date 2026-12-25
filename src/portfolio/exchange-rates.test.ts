import { areRatesFresh, readExchangeRates } from './exchange-rates';

const answer = [
  { date: '2026-03-01', base: 'EUR', quote: 'GBP', rate: 0.8 },
  { date: '2026-03-02', base: 'EUR', quote: 'USD', rate: 1.25 },
];

test('turns "per euro" into "in euros", with the newest date', () => {
  expect(readExchangeRates(answer)).toEqual({
    rates: { GBP: 1.25, USD: 0.8 },
    date: '2026-03-02',
  });
});

test.each([
  ['not a list', { message: 'error' }],
  ['empty', []],
  ['a currency missing', [answer[0]]],
  ['a zero rate', [answer[0], { ...answer[1], rate: 0 }]],
  ['a rate that is text', [answer[0], { ...answer[1], rate: '1.25' }]],
  ['no date', [answer[0], { ...answer[1], date: undefined }]],
  ['nonsense entries', [null, 3]],
])('gives nothing for an answer that is %s', (_name, body) => {
  expect(readExchangeRates(body)).toBeNull();
});

test('rates stay fresh for 24 hours', () => {
  const hour = 60 * 60 * 1000;
  const saved = { rates: {}, date: null, fetchedAt: 100 * hour };
  expect(areRatesFresh(saved, 100 * hour)).toBe(true);
  expect(areRatesFresh(saved, 124 * hour - 1)).toBe(true);
  expect(areRatesFresh(saved, 124 * hour)).toBe(false);
  expect(areRatesFresh(saved, 99 * hour)).toBe(false);
  expect(areRatesFresh({ ...saved, fetchedAt: null }, 100 * hour)).toBe(false);
});
