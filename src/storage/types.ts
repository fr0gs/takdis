import type { ExchangeRates, Investment } from '@/portfolio/types';

/** Everything the app stores. Writes are all or nothing. */
export interface PortfolioStorage {
  getInvestments(): Promise<Investment[]>;
  /** Adds new investments and replaces the ones with the same id. */
  saveInvestments(investments: Investment[], options: { removeDemo: boolean }): Promise<void>;
  deleteInvestments(which: 'all' | 'demo'): Promise<void>;
  getRates(): Promise<ExchangeRates>;
  /** Replaces the saved rate of every currency given. */
  saveRates(rates: ExchangeRates): Promise<void>;
}
