import { demoInvestments } from './demo-data';
import { gain, summarize } from './totals';
import type { Investment } from './types';

const base: Investment = {
  id: '1',
  platform: 'crowdcube',
  company: 'Acme',
  industry: '',
  country: '',
  date: '2024-01-01',
  instrument: '',
  currency: 'EUR',
  amountInvested: 100,
  shares: null,
  sharePrice: null,
  currentValue: null,
  valuationDate: null,
  status: 'active',
  proceeds: null,
  isDemo: false,
};
const make = (changes: Partial<Investment>, index: number): Investment => ({
  ...base,
  id: String(index),
  ...changes,
});

const mixed = [
  { currentValue: 150 },
  { platform: 'wefunder' as const, company: 'Beta', currency: 'USD' as const, amountInvested: 200 },
  { company: 'ACMÉ', currency: 'GBP' as const, currentValue: 80 },
].map(make);

test('shows one total per currency until every rate is known', () => {
  for (const rates of [{}, { GBP: 1.2 }]) {
    const summary = summarize(mixed, rates);
    expect(summary.groups.map((group) => [group.currency, group.invested, group.value])).toEqual([
      ['EUR', 100, 150],
      ['GBP', 100, 80],
      ['USD', 200, 200],
    ]);
  }
  expect(summarize(mixed, { GBP: 1.2 }).missingRates).toEqual(['USD']);
});

test('converts everything to EUR once the rates are known, split by platform', () => {
  const summary = summarize(mixed, { GBP: 1.2, USD: 0.9 });
  expect(summary.groups).toEqual([
    {
      currency: 'EUR',
      invested: 400,
      value: 426,
      proceeds: 0,
      platforms: [
        { platform: 'crowdcube', companies: 1, currency: 'EUR', invested: 220, value: 246, proceeds: 0 },
        { platform: 'wefunder', companies: 1, currency: 'EUR', invested: 180, value: 180, proceeds: 0 },
      ],
    },
  ]);
  expect(summary.companies).toBe(2);
  expect(summary.valuedAtCost).toBe(1);
});

test('needs no rates for a portfolio in euros', () => {
  expect(summarize([make({}, 1)], {}).groups).toHaveLength(1);
  expect(summarize([make({}, 1)], {}).missingRates).toEqual([]);
});

test('counts what was received from exits, not a value that is no longer held', () => {
  const exits = [
    make({ status: 'exited', currentValue: 300, proceeds: 250 }, 1),
    make({ status: 'written_off', currentValue: null }, 2),
  ];
  const [group] = summarize(exits, {}).groups;
  expect(group).toMatchObject({ invested: 200, value: 0, proceeds: 250 });
  expect(gain(group!)).toEqual({ amount: 50, ratio: 0.25 });
});

test('adds cents without floating point noise', () => {
  const cents = [0.1, 0.2, 0.3].map((amountInvested, index) => make({ amountInvested }, index));
  expect(summarize(cents, {}).groups[0]?.invested).toBe(0.6);
});

test('an empty portfolio has no totals', () => {
  expect(summarize([], {})).toEqual({ companies: 0, groups: [], missingRates: [], valuedAtCost: 0 });
});

test('the platform split adds up to the total', () => {
  for (const group of summarize(demoInvestments(), {}).groups) {
    const sum = group.platforms.reduce((total, share) => total + share.invested, 0);
    expect(sum).toBeCloseTo(group.invested, 2);
  }
});
