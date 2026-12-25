import { normalizeText, type Company } from './companies';
import { PLATFORMS, STATUSES, type Investment, type Platform, type Status } from './types';

/**
 * Within one group the choices are alternatives (Crowdcube or Wefunder); between groups they all
 * have to match. An empty group doesn't filter. Industries and countries are normalized text, and
 * '' stands for "not set".
 */
export interface Filters {
  query: string;
  platforms: Platform[];
  industries: string[];
  countries: string[];
  statuses: Status[];
}

export const NO_FILTERS: Filters = {
  query: '',
  platforms: [],
  industries: [],
  countries: [],
  statuses: [],
};

export type FilterGroup = Exclude<keyof Filters, 'query'>;

export interface CompanyMatch {
  company: Company;
  /** Only the rounds that match the platform and status filters. */
  rounds: Investment[];
}

export function applyFilters(companies: readonly Company[], filters: Filters): CompanyMatch[] {
  const query = normalizeText(filters.query);
  const allows = <T>(choices: readonly T[], value: T) =>
    choices.length === 0 || choices.includes(value);

  return companies.flatMap((company) => {
    if (!company.key.includes(query)) return [];
    if (!allows(filters.industries, normalizeText(company.industry))) return [];
    if (!allows(filters.countries, normalizeText(company.country))) return [];
    const rounds = company.rounds.filter(
      (round) => allows(filters.platforms, round.platform) && allows(filters.statuses, round.status),
    );
    return rounds.length > 0 ? [{ company, rounds }] : [];
  });
}

export function countActiveFilters(filters: Filters): number {
  return (
    filters.platforms.length +
    filters.industries.length +
    filters.countries.length +
    filters.statuses.length
  );
}

export function toggleFilter<G extends FilterGroup>(
  filters: Filters,
  group: G,
  value: Filters[G][number],
): Filters {
  const current: readonly Filters[FilterGroup][number][] = filters[group];
  return {
    ...filters,
    [group]: current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value],
  };
}

export interface TextOption {
  value: string;
  label: string;
}

export interface FilterOptions {
  platforms: Platform[];
  statuses: Status[];
  industries: TextOption[];
  countries: TextOption[];
}

/** Only offers choices that exist in the portfolio. */
export function filterOptions(companies: readonly Company[]): FilterOptions {
  const rounds = companies.flatMap((company) => company.rounds);
  const textOptions = (read: (company: Company) => string): TextOption[] => {
    const labels = new Map<string, string>();
    for (const company of companies) {
      const value = normalizeText(read(company));
      if (!labels.has(value)) labels.set(value, read(company) || 'Not set');
    }
    return [...labels]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => Number(a.value === '') - Number(b.value === '') || a.value.localeCompare(b.value));
  };
  return {
    platforms: PLATFORMS.filter((platform) => rounds.some((round) => round.platform === platform)),
    statuses: STATUSES.filter((status) => rounds.some((round) => round.status === status)),
    industries: textOptions((company) => company.industry),
    countries: textOptions((company) => company.country),
  };
}
