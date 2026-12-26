import { industryChoices, industryNamed } from './industries';

test('offers each industry once, in alphabetical order, as it was first written', () => {
  expect(industryChoices(['Real Estate', '', 'energy', 'Energy', ' real   estate ', 'Édition'])).toEqual(
    ['Édition', 'energy', 'Real Estate'],
  );
});

test('typing an industry that exists does not make a second one', () => {
  expect(industryNamed('  real estate ', ['Energy', 'Real Estate'])).toBe('Real Estate');
});

test('tidies the spaces of a new industry', () => {
  expect(industryNamed('  Space   travel ', ['Energy'])).toBe('Space travel');
});
