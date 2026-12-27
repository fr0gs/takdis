/**
 * A search only finds news in its own language. `edition` is Google's name for it. `words` are ones
 * that news about a startup tends to have, and that other news doesn't: they keep most of the horse
 * races out of the news about a startup called Sunday. Words such as "business", "company" or
 * "funding" don't work: they are in the menu of every news site, and Google searches that too.
 */
export const LANGUAGES = {
  en: {
    edition: { hl: 'en-GB', gl: 'GB', ceid: 'GB:en' },
    words: ['startup', 'start-up', 'founder', 'CEO', 'investors', 'crowdfunding'],
  },
  es: {
    edition: { hl: 'es', gl: 'ES', ceid: 'ES:es' },
    words: ['startup', 'fundador', 'CEO', 'inversores', 'crowdfunding', 'ronda de inversión'],
  },
  fr: {
    edition: { hl: 'fr', gl: 'FR', ceid: 'FR:fr' },
    words: ['startup', 'start-up', 'fondateur', 'PDG', 'investisseurs', 'levée de fonds'],
  },
  de: {
    edition: { hl: 'de', gl: 'DE', ceid: 'DE:de' },
    words: ['Startup', 'Start-up', 'Gründer', 'CEO', 'Investoren', 'Finanzierungsrunde'],
  },
  it: {
    edition: { hl: 'it', gl: 'IT', ceid: 'IT:it' },
    words: ['startup', 'start-up', 'fondatore', 'CEO', 'investitori', 'crowdfunding'],
  },
  pt: {
    edition: { hl: 'pt-PT', gl: 'PT', ceid: 'PT:pt-150' },
    words: ['startup', 'fundador', 'CEO', 'investidores', 'crowdfunding', 'ronda de investimento'],
  },
  nl: {
    edition: { hl: 'nl', gl: 'NL', ceid: 'NL:nl' },
    words: ['startup', 'start-up', 'oprichter', 'CEO', 'investeerders', 'crowdfunding'],
  },
} as const;

export type Language = keyof typeof LANGUAGES;

export const isLanguage = (value: string): value is Language => Object.hasOwn(LANGUAGES, value);
