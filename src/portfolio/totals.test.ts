import { demoInvestments } from './demo-data';
import { defaultCurrency, gain, summarize } from './totals';
import { CURRENCIES, type Currency, type Investment } from './types';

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
  campaignLink: '',
  companyWebsite: '',
  downloadDate: '2024-01-01',
  edited: [],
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
    const summary = summarize(mixed, rates, 'EUR');
    expect(summary.totals.map((money) => [money.currency, money.invested, money.value])).toEqual([
      ['EUR', 100, 150],
      ['GBP', 100, 80],
      ['USD', 200, 200],
    ]);
    expect(summary.platforms.map(({ share }) => share)).toEqual([null, null]);
  }
  expect(summarize(mixed, { GBP: 1.2 }, 'EUR').missingRates).toEqual(['USD']);
});

test('converts the total to the chosen currency once the rates are known', () => {
  const total = (currency: Currency) => summarize(mixed, { GBP: 1.2, USD: 0.9 }, currency).totals;
  expect(total('EUR')).toEqual([{ currency: 'EUR', invested: 400, value: 426, proceeds: 0 }]);
  expect(total('GBP')).toEqual([{ currency: 'GBP', invested: 333.33, value: 355, proceeds: 0 }]);
  expect(total('USD')).toEqual([{ currency: 'USD', invested: 444.44, value: 473.33, proceeds: 0 }]);
});

test('splits by platform in the currencies that were paid, whatever the total is in', () => {
  for (const currency of CURRENCIES) {
    const summary = summarize(mixed, { GBP: 1.2, USD: 0.9 }, currency);
    expect(summary.platforms).toEqual([
      {
        platform: 'crowdcube',
        companies: 1,
        amounts: [
          { currency: 'EUR', invested: 100, value: 150, proceeds: 0 },
          { currency: 'GBP', invested: 100, value: 80, proceeds: 0 },
        ],
        share: expect.closeTo(246 / 426, 4),
      },
      {
        platform: 'wefunder',
        companies: 1,
        amounts: [{ currency: 'USD', invested: 200, value: 200, proceeds: 0 }],
        share: expect.closeTo(180 / 426, 4),
      },
    ]);
    expect(summary.companies).toBe(2);
    expect(summary.valuedAtCost).toBe(1);
  }
});

test('asks only for the rates that the chosen currency needs', () => {
  const missing = (currencies: Currency[], to: Currency) =>
    summarize(currencies.map((currency, index) => make({ currency }, index)), {}, to).missingRates;
  expect(missing(['EUR'], 'EUR')).toEqual([]);
  expect(missing(['GBP'], 'GBP')).toEqual([]);
  expect(missing(['GBP'], 'EUR')).toEqual(['GBP']);
  expect(missing(['EUR'], 'GBP')).toEqual(['GBP']);
  expect(missing(['GBP'], 'USD')).toEqual(['GBP', 'USD']);
});

test('starts in EUR, or in the only currency that can show one total', () => {
  const pounds = [make({ currency: 'GBP' }, 1)];
  expect(defaultCurrency(mixed, {})).toBe('EUR');
  expect(defaultCurrency(mixed, { GBP: 1.2, USD: 0.9 })).toBe('EUR');
  expect(defaultCurrency(pounds, {})).toBe('GBP');
  expect(defaultCurrency(pounds, { GBP: 1.2 })).toBe('EUR');
});

test('counts what was received from exits, not a value that is no longer held', () => {
  const exits = [
    make({ status: 'exited', currentValue: 300, proceeds: 250 }, 1),
    make({ status: 'written_off', currentValue: null }, 2),
  ];
  const [total] = summarize(exits, {}, 'EUR').totals;
  expect(total).toMatchObject({ invested: 200, value: 0, proceeds: 250 });
  expect(gain(total!)).toEqual({ amount: 50, ratio: 0.25 });
});

test('adds cents without floating point noise', () => {
  const cents = [0.1, 0.2, 0.3].map((amountInvested, index) => make({ amountInvested }, index));
  expect(summarize(cents, {}, 'EUR').totals[0]?.invested).toBe(0.6);
});

test('an empty portfolio has no totals', () => {
  expect(summarize([], {}, 'EUR')).toEqual({
    companies: 0,
    totals: [],
    platforms: [],
    missingRates: [],
    valuedAtCost: 0,
  });
});

test('the platform split adds up to the total', () => {
  const { totals, platforms } = summarize(demoInvestments(), {}, 'EUR');
  expect(totals).toHaveLength(3);
  for (const total of totals) {
    const amounts = platforms.flatMap((platform) => platform.amounts);
    const sum = amounts
      .filter(({ currency }) => currency === total.currency)
      .reduce((invested, amount) => invested + amount.invested, 0);
    expect(sum).toBeCloseTo(total.invested, 2);
  }
  const converted = summarize(demoInvestments(), { GBP: 1.2, USD: 0.9 }, 'USD').platforms;
  expect(converted.reduce((sum, { share }) => sum + share!, 0)).toBeCloseTo(1, 4);
});
