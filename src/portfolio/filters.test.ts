import { groupByCompany } from './companies';
import { demoInvestments } from './demo-data';
import { applyFilters, countActiveFilters, filterOptions, NO_FILTERS, toggleFilter } from './filters';

const companies = groupByCompany(demoInvestments());
const names = (filters: Partial<typeof NO_FILTERS>) =>
  applyFilters(companies, { ...NO_FILTERS, ...filters }).map(({ company }) => company.name);

test('groups rounds of one company across platforms, newest first', () => {
  const company = companies.find(({ name }) => name === 'Bramblebot Robotics');
  expect(company?.rounds.map((round) => round.date)).toEqual(['2024-05-20', '2022-09-05', '2020-02-14']);
});

test('searches names without caring about case or accents', () => {
  expect(names({ query: '  tÍDE' })).toEqual(['Tidewell Marine']);
  expect(names({ query: 'nothing like this' })).toEqual([]);
});

test('choices in one group are alternatives, and groups combine', () => {
  expect(names({ countries: ['spain', 'germany'] })).toEqual(['Casa Tejado Solar', 'Lumi Kettle']);
  expect(names({ industries: ['fintech'] })).toEqual(['Nimbus Ledger', 'Pinefold Finance']);
  expect(names({ industries: ['fintech'], platforms: ['wefunder'] })).toEqual(['Nimbus Ledger']);
  expect(names({ industries: ['fintech'], platforms: ['wefunder'], statuses: ['exited'] })).toEqual([]);
});

test('keeps only the rounds that match the platform and status', () => {
  const [match] = applyFilters(companies, {
    ...NO_FILTERS,
    query: 'bramblebot',
    platforms: ['republic_europe'],
  });
  expect(match?.rounds).toHaveLength(1);
  expect(match?.company.rounds).toHaveLength(3);
});

test('switches choices on and off', () => {
  const on = toggleFilter(toggleFilter(NO_FILTERS, 'platforms', 'crowdcube'), 'countries', 'spain');
  expect(countActiveFilters(on)).toBe(2);
  expect(toggleFilter(toggleFilter(on, 'platforms', 'crowdcube'), 'countries', 'spain')).toEqual(NO_FILTERS);
});

test('offers only what the portfolio has, with "Not set" last', () => {
  const [first, ...rest] = demoInvestments();
  const options = filterOptions(
    groupByCompany([
      { ...first!, company: 'No Country Ltd', country: '' },
      ...rest.filter((investment) => investment.platform === 'wefunder'),
    ]),
  );
  expect(options.platforms).toEqual(['crowdcube', 'wefunder']);
  expect(options.countries).toEqual([
    { value: 'united states', label: 'United States' },
    { value: '', label: 'Not set' },
  ]);
});
