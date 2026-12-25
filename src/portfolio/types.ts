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

/** How many euros one unit of the currency is worth. Entered by hand in Settings. */
export type Rates = Partial<Record<ForeignCurrency, number>>;

/** One investment round: one row of the CSV. Dates are `YYYY-MM-DD`. */
export interface Investment {
  /** Built from the facts of the purchase, so importing the same row again finds the same id. */
  id: string;
  platform: Platform;
  company: string;
  industry: string;
  country: string;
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
  isDemo: boolean;
}
