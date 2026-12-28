import assert from 'node:assert/strict';
import { test } from 'node:test';

import { contextOf, mentions, searchName } from '../core/relevance.ts';
import { currentsQuery } from '../core/sources/currents.ts';
import { googleQuery } from '../core/sources/google-news.ts';
import { LANGUAGES, type Language } from '../core/sources/languages.ts';
import { tavilyQuery } from '../core/sources/tavily.ts';
import { industryTerms } from '../core/topics.ts';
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

const nimbus = company('Nimbus Ltd', {
  industry: 'Fintech',
  website: 'https://www.nimbus.example/about',
  campaignLinks: ['https://www.crowdcube.com/companies/nimbus', 'https://europe.republic.com/nimbus'],
});

test('asks for the name, what the company does, and that it is a startup', () => {
  assert.equal(
    googleQuery(company('Nimbus', { industry: 'Fintech', website: 'https://nimbus.example' }), 'en', 7),
    '"Nimbus" when:7d (Fintech OR "nimbus.example" OR "personal finance" OR "investing app" OR neobank' +
      ' OR "digital payments") (startup OR "start-up" OR founder OR CEO OR investors OR crowdfunding)',
  );
  assert.equal(
    currentsQuery(nimbus, 'es'),
    '"Nimbus" AND (Fintech OR "nimbus.example" OR "finanzas personales" OR neobanco' +
      ' OR "pagos digitales" OR "servicios financieros")',
  );
  assert.equal(
    tavilyQuery(nimbus),
    'Business and startup investing news about the startup "Nimbus"' +
      ' (Fintech, nimbus.example, Crowdcube, Republic Europe)',
  );
  assert.deepEqual(contextOf(nimbus, 'en').startup.slice(-2), ['Crowdcube', 'Republic Europe']);
});

test('without an industry, asks for a startup or its website', () => {
  const about = company('Nimbus', { website: 'https://nimbus.example' });
  const startup = '(startup OR "start-up" OR founder OR CEO OR investors OR crowdfunding OR "nimbus.example")';
  assert.equal(googleQuery(about, 'en', 90), `"Nimbus" when:90d ${startup}`);
  assert.equal(currentsQuery(about, 'en'), `"Nimbus" AND ${startup}`);
  assert.doesNotMatch(googleQuery(company('Nimbus', { website: 'not a link' }), 'en', 7), /not a link/);
  assert.equal(
    tavilyQuery(company('Nimbus')),
    'Business and startup investing news about the startup "Nimbus"',
  );
});

test('reads an industry in any language, and searches in the language of the source', () => {
  const related = (industry: string, language: Language = 'en') =>
    industryTerms(industry, language).related[0];
  const typed = (industry: string) => industryTerms(industry, 'en').typed;
  assert.equal(related('Food & drink'), 'foodtech');
  assert.equal(related('Alimentación'), 'foodtech');
  assert.equal(related('Energía', 'de'), 'Cleantech');
  assert.equal(related('MOBILITY', 'es'), 'movilidad');
  // The menu of a newspaper has these too.
  assert.deepEqual(typed('Food & drink'), []);
  assert.deepEqual(typed('Finance and insurance'), []);
  assert.deepEqual(typed('Finance, Insurtech'), ['Insurtech']);
  assert.deepEqual(typed('Pet food'), ['Pet food']);
  // Technology is only the topic when there is no other.
  assert.equal(related('Food tech'), 'foodtech');
  assert.equal(related('Technology'), 'software');
  assert.deepEqual(industryTerms('Health & fintech', 'en').related.slice(0, 2), ['fintech', 'healthtech']);
  assert.deepEqual(industryTerms('Pottery "(kilns)"', 'en'), { typed: ['Pottery kilns'], related: [] });
  assert.deepEqual(industryTerms(' & ', 'en'), { typed: [], related: [] });
});

test('stays within the words that Google reads', () => {
  const industries = ['', 'Finance', 'Food', 'Health', 'Mobility', 'Energy', 'Property', 'Education'];
  industries.push('Consumer', 'Travel', 'Media', 'Hardware', 'Technology', 'Health & fintech, Pottery');
  for (const language of Object.keys(LANGUAGES) as Language[]) {
    for (const industry of industries) {
      const about = company('Harbor & Finch Coffee', { ...nimbus, name: 'Harbor & Finch Coffee', industry });
      const query = googleQuery(about, language, 90);
      const groups = query.match(/\([^()]+\)/g)!;
      assert.ok(query.match(/[\p{L}\p{N}]+/gu)!.length <= 32, query);
      assert.equal(groups.length, industry ? 2 : 1, query);
      if (industry) assert.ok(groups[0]!.split(' OR ').length >= 2, query);
    }
  }
});
