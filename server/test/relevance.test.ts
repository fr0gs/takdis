import assert from 'node:assert/strict';
import { test } from 'node:test';

import { booleanQuery, contextOf, mentions, searchName } from '../core/relevance.ts';
import { company } from './helpers.ts';

test('leaves the legal form out of the name', () => {
  const names = {
    'Oddly Ltd': 'Oddly',
    'Oddly, Inc.': 'Oddly',
    'Oddly (Oddly Holdings Limited)': 'Oddly',
    'Tejado Solar S.L.': 'Tejado Solar',
    'Salsa': 'Salsa',
    'Harbor & Finch Coffee': 'Harbor & Finch Coffee',
    'Ltd': 'Ltd',
  };
  for (const [name, expected] of Object.entries(names)) assert.equal(searchName(name), expected);
});

test('finds the name only as separate words, with its capital', () => {
  assert.ok(mentions('Sprout Ltd', 'Sprout raises £2m'));
  assert.ok(mentions('Sprout', 'Funding: SPROUT’s new round'));
  assert.ok(mentions('Café Órbita', 'El Cafe Orbita abre en Lugo'));
  assert.ok(mentions('C++ Robotics', 'Why C++ Robotics grows'));
  assert.ok(!mentions('Sprout', 'Sprouts for Christmas'));
  assert.ok(!mentions('Sprout', 'A recipe with one brussels sprout'));
  assert.ok(!mentions('Orbi', 'Órbita opens'));
});

test('uses the industry, website and platforms as context', () => {
  const about = company('Oddly Ltd', {
    industry: 'Food & drink',
    website: 'https://www.oddly.example/about',
    campaignLinks: ['https://www.crowdcube.com/companies/oddly', 'https://europe.republic.com/oddly'],
  });
  assert.deepEqual(contextOf(about), ['Food', 'drink', 'oddly.example', 'Crowdcube', 'Republic Europe']);
  assert.equal(
    booleanQuery(about, ['startup']),
    '"Oddly" AND (Food OR drink OR "oddly.example" OR Crowdcube OR "Republic Europe" OR startup)',
  );
  assert.deepEqual(contextOf(company('Oddly', { website: 'not a link' })), []);
});
