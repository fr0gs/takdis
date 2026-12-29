import { groupByCompany } from './companies';
import { demoInvestments } from './demo-data';
import {
  bestAndWorst,
  buildInsights,
  fullMonths,
  splitByIndustry,
  splitByPlatform,
  valuationAge,
} from './insights';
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
  campaignLink: '',
  companyWebsite: '',
  downloadDate: '2024-01-01',
  edited: [],
  isDemo: false,
};
const make = (...changes: Partial<Investment>[]): Investment[] =>
  changes.map((change, index) => ({ ...base, id: String(index), ...change }));

const TODAY = '2026-01-15';
const RATES = { GBP: 1.2, USD: 0.9 };

/** The graphs when there is one set of them. */
function single(investments: Investment[], rates = RATES, today = TODAY) {
  const { views } = buildInsights(investments, rates, 'EUR', today);
  expect(views).toHaveLength(1);
  return views[0]!;
}

test('a multiple is the value still held plus the money received, over the amount invested', () => {
  const { multiples } = single(
    make(
      { company: 'Held', currentValue: 150 },
      { company: 'Held', amountInvested: 300, currentValue: 450 },
      { company: 'Partly sold', status: 'partially_exited', currentValue: 60, proceeds: 90 },
      // The value of a round that is no longer held does not count.
      { company: 'Sold', status: 'exited', currentValue: 999, proceeds: 250 },
      { company: 'Failed', status: 'written_off', currentValue: 999 },
      { company: 'No value' },
    ),
  );
  expect(multiples.map(({ name, multiple }) => [name, multiple])).toEqual([
    ['Sold', 2.5],
    ['Held', 1.5],
    ['Partly sold', 1.5],
    ['No value', 1],
    ['Failed', 0],
  ]);
  expect(multiples[1]).toMatchObject({ invested: 400, returned: 600, rounds: 2 });
});

test('between equal multiples, the largest gain comes first and the largest loss last', () => {
  const { multiples } = single(
    make(
      { company: 'A small loss', status: 'written_off', amountInvested: 10 },
      { company: 'B large loss', status: 'written_off', amountInvested: 1000 },
      { company: 'C small gain', amountInvested: 10, currentValue: 20 },
      { company: 'D large gain', amountInvested: 1000, currentValue: 2000 },
    ),
  );
  expect(multiples.map(({ name }) => name)).toEqual([
    'D large gain',
    'C small gain',
    'A small loss',
    'B large loss',
  ]);
});

test('says which multiples rest on missing information', () => {
  const [sold, held] = single(
    make(
      { company: 'Held', currentValue: 100 },
      { company: 'Held' },
      { company: 'Sold', status: 'exited', proceeds: 300 },
      { company: 'Sold', status: 'exited' },
    ),
  ).multiples;
  expect(held).toMatchObject({ rounds: 2, valuedAtCost: 1, exitsWithoutProceeds: 0 });
  expect(sold).toMatchObject({ rounds: 2, valuedAtCost: 0, exitsWithoutProceeds: 1 });
});

test('leaves out a multiple for a company that nothing was paid for', () => {
  expect(single(make({ amountInvested: 0, currentValue: 10 })).multiples).toEqual([]);
});

test('converts the rounds of a company in different currencies when the rates are known', () => {
  const rounds = make(
    { currentValue: 200 },
    { currency: 'GBP', amountInvested: 100, currentValue: 100 },
  );
  const [company] = single(rounds).multiples;
  expect(company).toMatchObject({ invested: 220, returned: 320 }); // 100 + 100 × 1.2
  // The multiple is the same in every currency.
  for (const currency of ['GBP', 'USD'] as const) {
    const [converted] = buildInsights(rounds, RATES, currency, TODAY).views[0]!.multiples;
    expect(converted!.multiple).toBeCloseTo(company!.multiple, 3);
  }
});

test('makes a set of graphs per currency paid while a rate is missing', () => {
  const rounds = make(
    { currentValue: 200, industry: 'Energy' },
    { currency: 'GBP', date: '2022-05-01', currentValue: 50 },
    { company: 'Beta', currency: 'USD', date: '' },
  );
  const { views, missingRates } = buildInsights(rounds, { GBP: 1.2 }, 'EUR', TODAY);
  expect(missingRates).toEqual(['USD']);
  expect(views.map(({ currency }) => currency)).toEqual(['EUR', 'GBP', 'USD']);
  const [euros, pounds, dollars] = views;
  expect(euros!.multiples).toMatchObject([{ name: 'Acme', multiple: 2, invested: 100 }]);
  expect(pounds!.multiples).toMatchObject([{ name: 'Acme', multiple: 0.5, invested: 100 }]);
  expect(euros!.years.map(({ year }) => year)).toEqual([2024]);
  expect(pounds!.years.map(({ year }) => year)).toEqual([2022]);
  expect(dollars!.years.map(({ year }) => year)).toEqual([null]);
  // The company's industry is known from one round, and holds for the others.
  expect(pounds!.industries).toMatchObject([{ label: 'Energy', value: 50, share: 1 }]);
});

test('needs no rate for a portfolio that was paid in the chosen currency', () => {
  const pounds = make({ currency: 'GBP' });
  const { views, missingRates } = buildInsights(pounds, {}, 'GBP', TODAY);
  expect(missingRates).toEqual([]);
  expect(views.map(({ currency }) => currency)).toEqual(['GBP']);
});

test('adds up what was invested in each year, with empty years and unknown dates', () => {
  const { years } = single(
    make(
      { date: '2021-12-31' },
      { date: '2024-01-01', status: 'written_off' },
      { date: '2024-06-01', currency: 'GBP' },
      { date: '', platform: 'republic_europe', amountInvested: 40 },
    ),
  );
  expect(years).toEqual([
    { year: 2021, invested: 100, investments: 1 },
    { year: 2022, invested: 0, investments: 0 },
    { year: 2023, invested: 0, investments: 0 },
    { year: 2024, invested: 220, investments: 2 },
    { year: null, invested: 40, investments: 1 },
  ]);
});

test('shows unknown dates alone when no date is known', () => {
  expect(single(make({ date: '' })).years).toEqual([{ year: null, invested: 100, investments: 1 }]);
});

test('divides the current value by industry, with what is not set last', () => {
  const { industries, countries } = single(
    make(
      { company: 'A', industry: 'Energy', country: 'Spain', currentValue: 100 },
      { company: 'B', industry: 'energy ', currentValue: 50 },
      { company: 'C', industry: 'Health', currentValue: 250 },
      { company: 'D', currentValue: 600 },
      // Nothing of these is still held.
      { company: 'E', industry: 'Robotics', status: 'exited', proceeds: 500 },
      { company: 'F', status: 'written_off' },
    ),
  );
  expect(industries).toEqual([
    { key: 'health', label: 'Health', value: 250, share: 0.25, companies: 1 },
    { key: 'energy', label: 'Energy', value: 150, share: 0.15, companies: 2 },
    { key: '', label: 'Not set', value: 600, share: 0.6, companies: 1 },
  ]);
  expect(countries.map(({ label, value }) => [label, value])).toEqual([
    ['Spain', 100],
    ['Not set', 900],
  ]);
});

test('counts whole calendar months', () => {
  expect(fullMonths('2025-07-15', '2026-01-15')).toBe(6);
  expect(fullMonths('2025-07-16', '2026-01-15')).toBe(5);
  expect(fullMonths('2024-01-15', '2026-01-15')).toBe(24);
  expect(fullMonths('2025-12-31', '2026-01-01')).toBe(0);
});

test('groups a valuation by its age', () => {
  const age = (valuationDate: string | null, currentValue: number | null = 1) =>
    valuationAge({ ...base, valuationDate, currentValue }, TODAY);
  expect(age('2026-01-15')).toBe('under_6_months');
  expect(age('2025-07-16')).toBe('under_6_months');
  expect(age('2025-07-15')).toBe('6_to_12_months');
  expect(age('2025-01-16')).toBe('6_to_12_months');
  expect(age('2025-01-15')).toBe('1_to_2_years');
  expect(age('2024-01-16')).toBe('1_to_2_years');
  expect(age('2024-01-15')).toBe('2_years_or_more');
  expect(age(null)).toBe('no_date');
  expect(age(null, null)).toBe('no_value');
  // A date without a value says nothing about what the round is worth.
  expect(age('2025-12-01', null)).toBe('no_value');
});

test('looks at the valuation of what is still held, and keeps the empty ages', () => {
  const { valuationAges } = single(
    make(
      { currentValue: 300, valuationDate: '2025-12-01' },
      { status: 'partially_exited', currentValue: 100, valuationDate: '2020-01-01' },
      { amountInvested: 600 },
      { status: 'exited', currentValue: 5000, valuationDate: '2025-12-01', proceeds: 1 },
      { status: 'written_off' },
    ),
  );
  expect(valuationAges).toEqual([
    { age: 'under_6_months', value: 300, share: 0.3, investments: 1 },
    { age: '6_to_12_months', value: 0, share: 0, investments: 0 },
    { age: '1_to_2_years', value: 0, share: 0, investments: 0 },
    { age: '2_years_or_more', value: 100, share: 0.1, investments: 1 },
    { age: 'no_value', value: 600, share: 0.6, investments: 1 },
  ]);
});

test('has nothing to divide when nothing is held any more', () => {
  const view = single(make({ status: 'written_off' }));
  expect(view.industries).toEqual([]);
  expect(view.countries).toEqual([]);
  expect(view.valuationAges).toEqual([]);
  expect(view.years).toHaveLength(1);
});

test('has no graphs for an empty portfolio', () => {
  expect(buildInsights([], {}, 'EUR', TODAY)).toEqual({
    views: [],
    missingRates: [],
    valuedAtCost: 0,
  });
});

test('folds only a long list, to its two ends', () => {
  const numbers = (count: number) => Array.from({ length: count }, (_, index) => index);
  expect(bestAndWorst(numbers(12))).toEqual({ best: numbers(12), hidden: 0, worst: [] });
  expect(bestAndWorst(numbers(13))).toEqual({
    best: [0, 1, 2, 3, 4],
    hidden: 3,
    worst: [8, 9, 10, 11, 12],
  });
});

test('the parts add up to the whole in the demo portfolio', () => {
  const view = single(demoInvestments());
  expect(view.years.reduce((sum, { invested }) => sum + invested, 0)).toBeCloseTo(8835, 2);
  for (const parts of [view.industries, view.countries, view.valuationAges]) {
    expect(parts.reduce((sum, { value }) => sum + value, 0)).toBeCloseTo(9783, 2);
    expect(parts.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(1, 6);
  }
  expect(view.multiples).toHaveLength(11);
});

describe('splitByIndustry', () => {
  const portfolio = groupByCompany(
    make(
      ...Array.from({ length: 10 }, (_, index) => ({
        company: `Company ${index}`,
        industry: `Industry ${index}`,
        currentValue: 1000 - index * 100,
      })),
      { company: 'Unknown', currentValue: 5000 },
    ),
  );
  const colors = (companies: typeof portfolio) =>
    splitByIndustry(companies, portfolio, RATES)[0]!.slices.map(({ label, color }) => [label, color]);

  test('the largest industries get the colours, and not set is last without one', () => {
    expect(colors(portfolio)).toEqual([
      ...Array.from({ length: 8 }, (_, index) => [`Industry ${index}`, index]),
      ['Industry 8', null],
      ['Industry 9', null],
      ['Not set', null],
    ]);
  });

  test('filtering keeps the colour of an industry and gives the free ones to the others', () => {
    const shown = portfolio.filter(({ name }) => ['Company 0', 'Company 3', 'Company 9'].includes(name));
    expect(colors(shown)).toEqual([
      ['Industry 0', 0],
      ['Industry 3', 3],
      ['Industry 9', 1],
    ]);
  });

  test('converts to EUR with rates, and has one split per currency without', () => {
    const companies = groupByCompany(
      make(
        { company: 'A', industry: 'Energy', currentValue: 100 },
        { company: 'B', industry: 'Health', currency: 'GBP', currentValue: 200 },
        { company: 'C', industry: 'energy', currency: 'GBP', currentValue: 50 },
        { company: 'D', industry: 'Food', status: 'exited', proceeds: 900 },
      ),
    );
    expect(splitByIndustry(companies, companies, RATES)).toMatchObject([
      { currency: 'EUR', value: 400, slices: [{ value: 240, share: 0.6 }, { value: 160, companies: 2 }] },
    ]);
    // Energy has the same colour in both.
    expect(splitByIndustry(companies, companies, null)).toMatchObject([
      { currency: 'EUR', value: 100, slices: [{ key: 'energy', color: 0, share: 1 }] },
      {
        currency: 'GBP',
        value: 250,
        slices: [
          { key: 'health', color: 1, share: 0.8 },
          { key: 'energy', color: 0, share: 0.2 },
        ],
      },
    ]);
  });

  test('is empty when nothing is held', () => {
    const companies = groupByCompany(make({ industry: 'Food', status: 'written_off' }));
    expect(splitByIndustry(companies, companies, RATES)).toEqual([
      { currency: 'EUR', value: 0, slices: [] },
    ]);
  });
});

describe('splitByPlatform', () => {
  const companies = groupByCompany(
    make(
      { company: 'A', platform: 'crowdcube', currentValue: 100 },
      // A company on two platforms counts once for each.
      { company: 'A', platform: 'wefunder', currency: 'USD', currentValue: 100 },
      { company: 'B', platform: 'wefunder', currency: 'USD', currentValue: 100 },
      { company: 'B', platform: 'wefunder', currency: 'USD', currentValue: 100 },
      // Nothing of it is held, but its platform lists it.
      { company: 'C', platform: 'republic_europe', status: 'exited', proceeds: 900 },
    ),
  );

  test('divides the value in EUR, largest first', () => {
    expect(splitByPlatform(companies, RATES)).toEqual([
      {
        currency: 'EUR',
        value: 370,
        slices: [
          { platform: 'wefunder', value: 270, share: 270 / 370, companies: 2 },
          { platform: 'crowdcube', value: 100, share: 100 / 370, companies: 1 },
          { platform: 'republic_europe', value: 0, share: 0, companies: 1 },
        ],
      },
    ]);
  });

  test('has one split per currency without rates', () => {
    expect(splitByPlatform(companies, null)).toMatchObject([
      {
        currency: 'EUR',
        value: 100,
        slices: [
          { platform: 'crowdcube', value: 100, share: 1 },
          { platform: 'republic_europe', value: 0, share: 0 },
        ],
      },
      { currency: 'USD', value: 300, slices: [{ platform: 'wefunder', share: 1, companies: 2 }] },
    ]);
  });

  test('has no shares when nothing is held', () => {
    const exited = groupByCompany(make({ status: 'written_off' }));
    expect(splitByPlatform(exited, RATES)).toEqual([
      {
        currency: 'EUR',
        value: 0,
        slices: [{ platform: 'crowdcube', value: 0, share: 0, companies: 1 }],
      },
    ]);
  });
});
