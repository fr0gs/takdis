import { STATUSES, type Investment, type Platform, type Status } from './types';

export interface Company {
  key: string;
  name: string;
  industry: string;
  country: string;
  website: string;
  /** Newest first. */
  rounds: Investment[];
}

/** Case, accents and extra spaces don't matter when comparing names. */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Rounds of the same company are grouped by name, even when they are on different platforms. */
export function groupByCompany(investments: readonly Investment[]): Company[] {
  const groups = new Map<string, Investment[]>();
  for (const investment of investments) {
    const key = normalizeText(investment.company);
    const rounds = groups.get(key);
    if (rounds) rounds.push(investment);
    else groups.set(key, [investment]);
  }
  return [...groups]
    .map(([key, unsorted]) => {
      const rounds = [...unsorted].sort((a, b) => b.date.localeCompare(a.date));
      return {
        key,
        name: rounds[0]!.company,
        industry: rounds.find((round) => round.industry)?.industry ?? '',
        country: rounds.find((round) => round.country)?.country ?? '',
        website: rounds.find((round) => round.companyWebsite)?.companyWebsite ?? '',
        rounds,
      };
    })
    .sort((a, b) => a.key.localeCompare(b.key));
}

export function platformsOf(rounds: readonly Investment[]): Platform[] {
  return [...new Set(rounds.map((round) => round.platform))];
}

export function statusesOf(rounds: readonly Investment[]): Status[] {
  return STATUSES.filter((status) => rounds.some((round) => round.status === status));
}
