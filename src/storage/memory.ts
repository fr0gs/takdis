import type { ExchangeRates, Investment } from '@/portfolio/types';

import type { PortfolioStorage } from './types';

/** Forgets everything when the page closes. Used on the web, which only exists for tests. */
export function createMemoryStorage(): PortfolioStorage {
  let investments = new Map<string, Investment>();
  let saved: ExchangeRates = { rates: {}, date: null, fetchedAt: null };

  const withoutDemo = () => new Map([...investments].filter(([, item]) => !item.isDemo));

  return {
    async getInvestments() {
      return [...investments.values()]
        .map((investment) => ({ ...investment }))
        .sort((a, b) => a.date.localeCompare(b.date) || (a.id < b.id ? -1 : 1));
    },
    async saveInvestments(items, { removeDemo }) {
      if (removeDemo) investments = withoutDemo();
      for (const item of items) investments.set(item.id, { ...item });
    },
    async deleteInvestments(which) {
      if (which === 'all') investments = new Map();
      else if (which === 'demo') investments = withoutDemo();
      else for (const id of which) investments.delete(id);
    },
    async getRates() {
      return { ...saved, rates: { ...saved.rates } };
    },
    async saveRates(next) {
      saved = { ...next, rates: { ...saved.rates, ...next.rates } };
    },
  };
}
