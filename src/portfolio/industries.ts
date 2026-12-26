/** Industries work like tags: any text, and each one that is in use can be chosen again. */
import { normalizeText } from './companies';

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

/**
 * The industries to choose from: each one once, however it is written, in alphabetical order. Of two
 * ways of writing one, the first in the list wins.
 */
export function industryChoices(industries: readonly string[]): string[] {
  const labels = new Map<string, string>();
  for (const industry of industries) {
    const key = normalizeText(industry);
    if (key && !labels.has(key)) labels.set(key, tidy(industry));
  }
  return [...labels].sort(([a], [b]) => a.localeCompare(b)).map(([, label]) => label);
}

/** The industry that was typed: the one there already is by that name, or a new one. */
export function industryNamed(typed: string, choices: readonly string[]): string {
  const key = normalizeText(typed);
  return choices.find((choice) => normalizeText(choice) === key) ?? tidy(typed);
}
