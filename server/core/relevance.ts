import { hostOf, withoutAccents } from './companies.ts';
import type { SyncedCompany } from './contract.ts';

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

/** What tells this company apart from others with its name: its industry, website and platforms. */
export function contextOf({ industry, website, campaignLinks }: SyncedCompany): string[] {
  const industries = industry.split(/\s*[&,/;]\s*|\s+and\s+/i);
  const hosts = campaignLinks.map(hostOf);
  const platforms = PLATFORMS.filter(([part]) => hosts.some((host) => host.includes(part)));
  const terms = [...industries, hostOf(website), ...platforms.map(([, name]) => name)];
  return [...new Set(terms.map((term) => term.replace(/["()]/g, '').trim()).filter(Boolean))];
}

const quoted = (term: string) => (/^[\p{L}\p{N}]+$/u.test(term) ? term : `"${term}"`);

/** `"Sunday" AND (fintech OR startup)`, in the way that Google and Currents both read it. */
export function booleanQuery(company: SyncedCompany, words: readonly string[]): string {
  const terms = [...contextOf(company), ...words].map(quoted);
  return `"${searchName(company.name)}" AND (${terms.join(' OR ')})`;
}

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
