import type { Histories } from '@/portfolio/history';
import type { ExchangeRates, Investment } from '@/portfolio/types';

/** Everything the app stores. Writes are all or nothing. */
export interface PortfolioStorage {
  getInvestments(): Promise<Investment[]>;
  getHistories(): Promise<Histories>;
  /**
   * Adds new investments and replaces the ones with the same id. Each history given replaces the
   * whole history of that investment, and the others stay as they are.
   */
  saveInvestments(
    investments: readonly Investment[],
    options: { removeDemo: boolean; histories?: Histories },
  ): Promise<void>;
  /** Every investment, only the example ones, or the ones with these ids. Their history goes too. */
  deleteInvestments(which: 'all' | 'demo' | readonly string[]): Promise<void>;
  getRates(): Promise<ExchangeRates>;
  /** Replaces the saved rate of every currency given. */
  saveRates(rates: ExchangeRates): Promise<void>;
}
