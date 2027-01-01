import { groupByCompany } from './companies';
import { demoInvestments } from './demo-data';
import { applyFilters, NO_FILTERS, type Filters } from './filters';
import { lastInvested, needsRates, oldestValuation, sortMatches, type SortOrder } from './sort';
import type { Investment, Rates } from './types';

const RATES: Rates = { GBP: 1.2, USD: 0.9 };

const matching = (filters: Partial<Filters> = {}, investments = demoInvestments()) =>
  applyFilters(groupByCompany(investments), { ...NO_FILTERS, ...filters });

const sorted = (order: SortOrder, matches = matching(), rates: Rates | null = RATES) =>
  sortMatches(matches, order, rates).map(({ company }) => company.name.split(' ')[0]);

const round = (company: string, facts: Partial<Investment>): Investment => ({
  ...demoInvestments()[0]!,
  id: `${company} ${JSON.stringify(facts)}`,
  company,
  ...facts,
});

test('by name is the order they come in', () => {
  expect(sorted('name')).toEqual(
    'Bramblebot Casa Dotty Harbor Lumi Nimbus Petal Pinefold Quillmark Skyloft Tidewell'.split(' '),
  );
});

test('by value puts the largest first, converted to one currency', () => {
  // Nimbus has 900 dollars, Harbor 1,000. In euros they are 810 and 900.
  expect(sorted('value')).toEqual(
    'Bramblebot Tidewell Casa Harbor Nimbus Petal Quillmark Lumi Dotty Pinefold Skyloft'.split(' '),
  );
});

test('by gain counts money received, and puts the biggest loss last', () => {
  expect(sorted('gain')).toEqual(
    'Bramblebot Pinefold Tidewell Nimbus Casa Quillmark Harbor Petal Lumi Dotty Skyloft'.split(' '),
  );
});

test('by date puts the company that was invested in last first', () => {
  expect(sorted('date')).toEqual(
    'Bramblebot Tidewell Casa Petal Nimbus Lumi Quillmark Harbor Skyloft Dotty Pinefold'.split(' '),
  );
});

test('by date leaves the unknown dates for last', () => {
  const matches = matching({}, [
    round('Without', { date: '' }),
    round('Old', { date: '2019-01-01' }),
    round('Partly', { date: '' }),
    round('Partly', { date: '2020-01-01' }),
  ]);
  expect(sorted('date', matches)).toEqual(['Partly', 'Old', 'Without']);
});

test('by valuation age puts the oldest valuation first, then those without one', () => {
  expect(sorted('valuation_age')).toEqual(
    'Harbor Lumi Nimbus Quillmark Tidewell Bramblebot Casa Petal Dotty Pinefold Skyloft'.split(' '),
  );
});

test('a valuation is as old as its oldest part that is still held', () => {
  expect(
    oldestValuation([
      round('A', { valuationDate: '2025-01-01' }),
      round('A', { valuationDate: '2023-01-01' }),
      round('A', { valuationDate: '2020-01-01', status: 'exited' }),
      round('A', { valuationDate: null }),
      round('A', { currentValue: null, valuationDate: '2021-01-01' }),
    ]),
  ).toEqual({ kind: 'dated', date: '2023-01-01' });
  expect(oldestValuation([round('A', { valuationDate: null })])).toEqual({ kind: 'undated' });
  expect(oldestValuation([round('A', { currentValue: null })])).toEqual({ kind: 'not_valued' });
  expect(oldestValuation([round('A', { status: 'written_off' })])).toEqual({ kind: 'nothing_held' });
});

test('counts only the rounds that the filters leave', () => {
  const matches = matching({ platforms: ['republic_europe'] });
  // Bramblebot has only its convertible of 300 pounds here.
  expect(sorted('value', matches)).toEqual(
    'Tidewell Quillmark Bramblebot Lumi Pinefold'.split(' '),
  );
  expect(lastInvested(matches[0]!.rounds)).toBe('2024-05-20');
  expect(oldestValuation(matches[0]!.rounds)).toEqual({ kind: 'not_valued' });
});

test('money in several currencies stays by name while a rate is missing', () => {
  expect(needsRates('value', matching(), null)).toBe(true);
  expect(needsRates('gain', matching(), null)).toBe(true);
  expect(needsRates('date', matching(), null)).toBe(false);
  expect(needsRates('value', matching(), RATES)).toBe(false);
  expect(sorted('value', matching(), null)).toEqual(sorted('name'));
  expect(sorted('date', matching(), null)).toEqual(sorted('date'));
});

test('one currency needs no rate to be compared', () => {
  const matches = matching({ platforms: ['wefunder'] });
  expect(needsRates('value', matches, null)).toBe(false);
  expect(sorted('value', matches, null)).toEqual(['Harbor', 'Nimbus', 'Petal', 'Skyloft']);
});
