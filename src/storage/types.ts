import type { Investment, Rates } from '@/portfolio/types';

/** Everything the app stores. Writes are all or nothing. */
export interface PortfolioStorage {
  getInvestments(): Promise<Investment[]>;
  /** Adds new investments and replaces the ones with the same id. */
  saveInvestments(investments: Investment[], options: { removeDemo: boolean }): Promise<void>;
  deleteInvestments(which: 'all' | 'demo'): Promise<void>;
  getRates(): Promise<Rates>;
  saveRates(rates: Rates): Promise<void>;
}
