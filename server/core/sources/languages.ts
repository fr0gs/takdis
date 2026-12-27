/**
 * A search only finds news in its own language. `edition` is Google's name for it. `words` are ones
 * that news about a company tends to have, and that news about an ordinary word doesn't: they keep
 * most of the horse races out of the news about a startup called Sunday.
 */
export const LANGUAGES = {
  en: {
    edition: { hl: 'en-GB', gl: 'GB', ceid: 'GB:en' },
    words: ['startup', 'company', 'funding', 'founder', 'crowdfunding'],
  },
  es: {
    edition: { hl: 'es', gl: 'ES', ceid: 'ES:es' },
    words: ['startup', 'empresa', 'financiación', 'fundador', 'crowdfunding'],
  },
  fr: {
    edition: { hl: 'fr', gl: 'FR', ceid: 'FR:fr' },
    words: ['startup', 'entreprise', 'financement', 'fondateur', 'crowdfunding'],
  },
  de: {
    edition: { hl: 'de', gl: 'DE', ceid: 'DE:de' },
    words: ['Startup', 'Unternehmen', 'Finanzierung', 'Gründer', 'Crowdfunding'],
  },
  it: {
    edition: { hl: 'it', gl: 'IT', ceid: 'IT:it' },
    words: ['startup', 'azienda', 'finanziamento', 'fondatore', 'crowdfunding'],
  },
  pt: {
    edition: { hl: 'pt-PT', gl: 'PT', ceid: 'PT:pt-150' },
    words: ['startup', 'empresa', 'financiamento', 'fundador', 'crowdfunding'],
  },
  nl: {
    edition: { hl: 'nl', gl: 'NL', ceid: 'NL:nl' },
    words: ['startup', 'bedrijf', 'financiering', 'oprichter', 'crowdfunding'],
  },
} as const;

export type Language = keyof typeof LANGUAGES;

export const isLanguage = (value: string): value is Language => Object.hasOwn(LANGUAGES, value);
