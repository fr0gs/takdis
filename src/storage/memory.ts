import type { HistoryEntry } from '@/portfolio/history';
import type { ExchangeRates, Investment } from '@/portfolio/types';

import type { PortfolioStorage } from './types';

/** Forgets everything when the page closes. Used on the web, which only exists for tests. */
export function createMemoryStorage(): PortfolioStorage {
  let investments = new Map<string, Investment>();
  const histories = new Map<string, readonly HistoryEntry[]>();
  let saved: ExchangeRates = { rates: {}, date: null, fetchedAt: null };

  const withoutDemo = () => new Map([...investments].filter(([, item]) => !item.isDemo));

  const forgetDeleted = () => {
    for (const id of histories.keys()) if (!investments.has(id)) histories.delete(id);
  };

  return {
    async getInvestments() {
      return [...investments.values()]
        .map((investment) => ({ ...investment }))
        .sort((a, b) => a.date.localeCompare(b.date) || (a.id < b.id ? -1 : 1));
    },
    async getHistories() {
      return Object.fromEntries([...histories].filter(([, entries]) => entries.length > 0));
    },
    async saveInvestments(items, { removeDemo, histories: next = {} }) {
      if (removeDemo) investments = withoutDemo();
      forgetDeleted();
      for (const item of items) investments.set(item.id, { ...item });
      for (const [id, entries] of Object.entries(next)) histories.set(id, [...entries]);
    },
    async deleteInvestments(which) {
      if (which === 'all') investments = new Map();
      else if (which === 'demo') investments = withoutDemo();
      else for (const id of which) investments.delete(id);
      forgetDeleted();
    },
    async getRates() {
      return { ...saved, rates: { ...saved.rates } };
    },
    async saveRates(next) {
      saved = { ...next, rates: { ...saved.rates, ...next.rates } };
    },
  };
}
