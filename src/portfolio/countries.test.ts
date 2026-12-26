import { COUNTRIES, findCountry, searchCountries } from './countries';
import { demoInvestments } from './demo-data';

const names = (query: string) => searchCountries(query).map((country) => country.name);

test('lists every country once, in alphabetical order, with its flag', () => {
  expect(COUNTRIES).toHaveLength(249);
  expect(new Set(COUNTRIES.map((country) => country.name)).size).toBe(249);
  expect(names('').slice(0, 3)).toEqual(['Afghanistan', 'Åland Islands', 'Albania']);
  expect(findCountry('Spain')).toEqual({ code: 'ES', name: 'Spain', flag: '🇪🇸' });
});

test('knows the countries of the demo data', () => {
  for (const { country } of demoInvestments()) expect(findCountry(country)).not.toBeNull();
});

test.each([
  ['spain', 'ES'],
  [' United  Kingdom ', 'GB'],
  ['UK', 'GB'],
  ['usa', 'US'],
  ['Bosnia and Herzegovina', 'BA'],
  ['Saint Lucia', 'LC'],
  ['Cote d’Ivoire', 'CI'],
  ['Türkiye', 'TR'],
  ['DE', 'DE'],
])('reads %s as %s', (text, code) => {
  expect(findCountry(text)?.code).toBe(code);
});

test.each(['', 'Europe', 'no', 'Spain and Portugal'])('has no country for "%s"', (text) => {
  expect(findCountry(text)).toBeNull();
});

test('finds a country by part of its name, with the closest first', () => {
  expect(names('uk')).toEqual(['United Kingdom', 'Ukraine']);
  expect(names('ger')).toEqual(['Germany', 'Algeria', 'Niger', 'Nigeria']);
  expect(names('atlantis')).toEqual([]);
});
