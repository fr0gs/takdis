import type { SyncedCompany, SyncRequest } from './contract.ts';

const MAX_COMPANIES = 500;
const MAX_TEXT = 500;
const MAX_LINKS = 50;

/** Case, accents and extra spaces don't matter when comparing names. The app does the same. */
export function companyKey(name: string): string {
  return withoutAccents(name).toLowerCase().replace(/\s+/g, ' ').trim();
}

export function withoutAccents(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= MAX_TEXT;

function readCompany(value: unknown): SyncedCompany | null {
  const { name, industry, website, campaignLinks } = (value ?? {}) as Record<string, unknown>;
  if (!isText(name) || !name.trim() || !isText(industry) || !isText(website)) return null;
  if (!Array.isArray(campaignLinks) || campaignLinks.length > MAX_LINKS) return null;
  if (!campaignLinks.every(isText)) return null;
  return { name: name.trim(), industry: industry.trim(), website, campaignLinks };
}

/**
 * Null when anything is wrong. The list replaces the saved one, so half a list would delete the
 * other half.
 */
export function readSyncRequest(body: unknown): SyncRequest | null {
  const { companies } = (body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(companies) || companies.length > MAX_COMPANIES) return null;
  const read = companies.map(readCompany);
  return read.every((company) => company !== null) ? { companies: read } : null;
}

/** `example.com`, or '' when it isn't a web address. */
export function hostOf(url: string): string {
  try {
    const { protocol, hostname } = new URL(url);
    return /^https?:$/.test(protocol) ? hostname.replace(/^www\./, '') : '';
  } catch {
    return '';
  }
}
