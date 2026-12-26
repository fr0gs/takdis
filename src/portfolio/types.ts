export const PLATFORMS = ['crowdcube', 'republic_europe', 'wefunder'] as const;
export type Platform = (typeof PLATFORMS)[number];
export const PLATFORM_LABELS: Record<Platform, string> = {
  crowdcube: 'Crowdcube',
  republic_europe: 'Republic Europe',
  wefunder: 'Wefunder',
};

export const STATUSES = ['active', 'partially_exited', 'exited', 'written_off'] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<Status, string> = {
  active: 'Active',
  partially_exited: 'Partially exited',
  exited: 'Exited',
  written_off: 'Written off',
};

export const CURRENCIES = ['EUR', 'GBP', 'USD'] as const;
export type Currency = (typeof CURRENCIES)[number];
export type ForeignCurrency = Exclude<Currency, 'EUR'>;
export const FOREIGN_CURRENCIES = CURRENCIES.filter(isForeign);
export function isForeign(currency: string): currency is ForeignCurrency {
  return currency !== 'EUR' && (CURRENCIES as readonly string[]).includes(currency);
}

/** How many euros one unit of the currency is worth. */
export type Rates = Partial<Record<ForeignCurrency, number>>;

export interface ExchangeRates {
  rates: Rates;
  /** The day the rates are from. Null without rates, or for ones typed in an older version. */
  date: string | null;
  /** When the app got them, in milliseconds since 1970. Null if it never did. */
  fetchedAt: number | null;
}

/**
 * What can be changed by hand, in the order of the CSV columns. Platform, company, currency and
 * amount invested can't: they identify the purchase.
 */
export const EDITABLE_FIELDS = [
  'industry',
  'country',
  'date',
  'instrument',
  'shares',
  'sharePrice',
  'currentValue',
  'valuationDate',
  'status',
  'proceeds',
  'campaignLink',
  'companyWebsite',
] as const;
export type EditableField = (typeof EDITABLE_FIELDS)[number];

/** One investment round: one row of the CSV. Dates are `YYYY-MM-DD`. */
export interface Investment {
  /** Built from the facts of the purchase, so importing the same row again finds the same id. */
  id: string;
  platform: Platform;
  company: string;
  industry: string;
  country: string;
  /** '' when it isn't known, which only Republic Europe allows. */
  date: string;
  instrument: string;
  currency: Currency;
  amountInvested: number;
  shares: number | null;
  sharePrice: number | null;
  currentValue: number | null;
  valuationDate: string | null;
  status: Status;
  proceeds: number | null;
  /** The page of the campaign that this round was bought in, '' without one. */
  campaignLink: string;
  /** The website of the company, '' without one. The app gives all its rounds the same. */
  companyWebsite: string;
  /**
   * The date as the platform's download states it, '' when it has none. It stays when `date` is
   * changed by hand, so that the next download still finds the investment.
   */
  downloadDate: string;
  /** The fields that were set by hand. A platform's download leaves them as they are. */
  edited: EditableField[];
  isDemo: boolean;
}
