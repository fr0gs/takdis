import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

import { groupByCompany, type Company } from '@/portfolio/companies';
import { demoInvestments } from '@/portfolio/demo-data';
import { areRatesFresh, type FetchedRates } from '@/portfolio/exchange-rates';
import type { ExchangeRates, Investment, Rates } from '@/portfolio/types';
import { fetchExchangeRates } from '@/rates/fetch';
import { useRefreshRates } from '@/rates/use-refresh-rates';
import { storage as deviceStorage } from '@/storage';
import type { PortfolioStorage } from '@/storage/types';

export interface Portfolio {
  investments: Investment[];
  companies: Company[];
  rates: Rates;
  /** The day the rates are from, when known. */
  ratesDate: string | null;
  /** True while the example investments are shown. They are never mixed with real ones. */
  isDemo: boolean;
  /** Saves new and changed investments, and removes the example ones. */
  importInvestments(investments: Investment[]): Promise<void>;
  /** Saves investments that were changed by hand. */
  updateInvestments(investments: Investment[]): Promise<void>;
  loadDemo(): Promise<void>;
  deleteInvestments(ids: readonly string[]): Promise<void>;
  deleteAll(): Promise<void>;
  /** Fetches and saves the rates now, however fresh they are. Rejects when that isn't possible. */
  refreshRates(): Promise<void>;
}

export type PortfolioState =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'ready'; portfolio: Portfolio };

interface Data {
  investments: Investment[];
  exchange: ExchangeRates;
}

type Load = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: Data };

const PortfolioContext = createContext<PortfolioState | null>(null);

async function read(storage: PortfolioStorage): Promise<Load> {
  try {
    const [investments, exchange] = await Promise.all([storage.getInvestments(), storage.getRates()]);
    return { status: 'ready', data: { investments, exchange } };
  } catch (error) {
    return { status: 'error', message: error instanceof Error ? error.message : String(error) };
  }
}

export function PortfolioProvider({
  storage = deviceStorage,
  fetchRates = fetchExchangeRates,
  children,
}: PropsWithChildren<{ storage?: PortfolioStorage; fetchRates?: () => Promise<FetchedRates> }>) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });

  const reload = useCallback(async () => setLoad(await read(storage)), [storage]);

  useEffect(() => {
    let current = true;
    void read(storage).then((next) => {
      if (current) setLoad(next);
    });
    return () => {
      current = false;
    };
  }, [storage]);

  const refreshRates = useCallback(async () => {
    await storage.saveRates({ ...(await fetchRates()), fetchedAt: Date.now() });
    await reload();
  }, [storage, fetchRates, reload]);
  const refreshOldRates = useCallback(async () => {
    if (!areRatesFresh(await storage.getRates(), Date.now())) await refreshRates();
  }, [storage, refreshRates]);
  useRefreshRates(refreshOldRates, load.status === 'ready');

  const state = useMemo((): PortfolioState => {
    if (load.status === 'loading') return load;
    if (load.status === 'error') {
      const retry = () => {
        setLoad({ status: 'loading' });
        void reload();
      };
      return { ...load, retry };
    }
    const {
      investments,
      exchange: { rates, date: ratesDate },
    } = load.data;
    // What is on screen always comes from storage, so it can't show something that wasn't saved.
    const change = async (write: Promise<void>) => {
      await write;
      await reload();
    };
    return {
      status: 'ready',
      portfolio: {
        investments,
        companies: groupByCompany(investments),
        rates,
        ratesDate,
        isDemo: investments.some((investment) => investment.isDemo),
        importInvestments: (items) => change(storage.saveInvestments(items, { removeDemo: true })),
        updateInvestments: (items) => change(storage.saveInvestments(items, { removeDemo: false })),
        loadDemo: () => change(storage.saveInvestments(demoInvestments(), { removeDemo: true })),
        deleteInvestments: (ids) => change(storage.deleteInvestments(ids)),
        deleteAll: () => change(storage.deleteInvestments('all')),
        refreshRates,
      },
    };
  }, [load, reload, storage, refreshRates]);

  return <PortfolioContext value={state}>{children}</PortfolioContext>;
}

export function usePortfolioState(): PortfolioState {
  const state = use(PortfolioContext);
  if (!state) throw new Error('PortfolioProvider is missing.');
  return state;
}

/** For screens, which are only shown once the portfolio is loaded. */
export function usePortfolio(): Portfolio {
  const state = usePortfolioState();
  if (state.status !== 'ready') throw new Error('The portfolio is not loaded yet.');
  return state.portfolio;
}
