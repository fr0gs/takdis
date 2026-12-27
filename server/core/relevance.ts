import { hostOf, withoutAccents } from './companies.ts';
import type { SyncedCompany } from './contract.ts';
import { LANGUAGES, type Language } from './sources/languages.ts';
import { industryTerms, unique } from './topics.ts';

/** News doesn't write the legal form: `Oddly Ltd`, `Oddly (Oddly Holdings Limited)`. */
const LEGAL_FORM =
  /[\s,]+(ltd|limited|plc|llp|inc|llc|corp|pbc|gmbh|ag|s\.?l\.?u?\.?|s\.?a\.?s?\.?|s\.?r\.?l\.?|b\.?v\.?|oü|ab)\.?$/i;

/** The name as news would write it. */
export function searchName(name: string): string {
  const plain = name.replace(/"/g, '').replace(/\s*\([^)]*\)\s*$/, '');
  return plain.replace(LEGAL_FORM, '').trim() || name;
}

const PLATFORMS = [
  ['crowdcube', 'Crowdcube'],
  ['seedrs', 'Seedrs'],
  ['republic', 'Republic Europe'],
  ['wefunder', 'Wefunder'],
] as const;

export function platformsOf({ campaignLinks }: SyncedCompany): string[] {
  const hosts = campaignLinks.map(hostOf);
  return PLATFORMS.filter(([part]) => hosts.some((host) => host.includes(part))).map(([, name]) => name);
}

export interface Context {
  /** What the company does, and its website. Empty when its industry isn't filled in. */
  topics: string[];
  /** What news about any startup says, and the platforms of its campaigns. */
  startup: string[];
}

/** What tells this company apart from everything else with its name. */
export function contextOf(company: SyncedCompany, language: Language): Context {
  const { typed, related } = industryTerms(company.industry, language);
  const site = [hostOf(company.website)].filter(Boolean);
  const startup = [...LANGUAGES[language].words, ...platformsOf(company)];
  const topics = unique([...typed, ...site, ...related]);
  // Little news has the address of a website, so it can't be the only topic.
  if (topics.length === site.length) return { topics: [], startup: [...startup, ...site] };
  return { topics, startup };
}

const quoted = (term: string) => (/^[\p{L}\p{N}]+$/u.test(term) ? term : `"${term}"`);

/** `("personal finance" OR fintech)`, in the way that Google and Currents both read it. */
export const anyOf = (terms: readonly string[]) => `(${terms.map(quoted).join(' OR ')})`;

/**
 * Whether the text has the name as separate words. With the name's own capital, so that `Sprout`
 * isn't found in a recipe for sprouts.
 */
export function mentions(name: string, text: string): boolean {
  const wanted = withoutAccents(searchName(name));
  const pattern = wanted
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\s+/g, '\\s+');
  const found = withoutAccents(text).matchAll(
    new RegExp(`(?<![\\p{L}\\p{N}])${pattern}(?![\\p{L}\\p{N}])`, 'giu'),
  );
  const startsWithCapital = /^\p{Lu}/u.test(wanted);
  return [...found].some(([match]) => !startsWithCapital || /^\p{Lu}/u.test(match));
}
