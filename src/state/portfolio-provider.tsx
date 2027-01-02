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
import { toIsoDate } from '@/portfolio/dates';
import { demoInvestments } from '@/portfolio/demo-data';
import { areRatesFresh, type FetchedRates } from '@/portfolio/exchange-rates';
import {
  correction,
  importedChange,
  nextHistories,
  type Change,
  type Histories,
} from '@/portfolio/history';
import type { PlannedRow } from '@/portfolio/plan-import';
import type { ExchangeRates, Investment, Rates } from '@/portfolio/types';
import { fetchExchangeRates } from '@/rates/fetch';
import { useRefreshRates } from '@/rates/use-refresh-rates';
import { storage as deviceStorage } from '@/storage';
import type { PortfolioStorage } from '@/storage/types';

export interface Portfolio {
  investments: Investment[];
  companies: Company[];
  /** What each investment was worth over time. */
  histories: Histories;
  rates: Rates;
  /** The day the rates are from, when known. */
  ratesDate: string | null;
  /** True while the example investments are shown. They are never mixed with real ones. */
  isDemo: boolean;
  /** Saves new and changed investments, and removes the example ones. */
  importInvestments(rows: readonly PlannedRow[]): Promise<void>;
  /** Saves corrections made by hand. They replace the last value in the history. */
  updateInvestments(investments: Investment[]): Promise<void>;
  /** Saves an investment that is worth something else now. The earlier values stay in its history. */
  addNewValue(investment: Investment): Promise<void>;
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
  histories: Histories;
  exchange: ExchangeRates;
}

type Load = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: Data };

const PortfolioContext = createContext<PortfolioState | null>(null);

async function read(storage: PortfolioStorage): Promise<Load> {
  try {
    const [investments, histories, exchange] = await Promise.all([
      storage.getInvestments(),
      storage.getHistories(),
      storage.getRates(),
    ]);
    return { status: 'ready', data: { investments, histories, exchange } };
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
      histories,
      exchange: { rates, date: ratesDate },
    } = load.data;
    // What is on screen always comes from storage, so it can't show something that wasn't saved.
    const change = async (write: Promise<void>) => {
      await write;
      await reload();
    };
    const save = (changes: readonly Change[], { removeDemo }: { removeDemo: boolean }) => {
      // Example investments that are about to go have no say in the history of the new ones.
      const staying = removeDemo ? investments.filter(({ isDemo }) => !isDemo) : investments;
      return change(
        storage.saveInvestments(
          changes.map(({ investment }) => investment),
          {
            removeDemo,
            histories: nextHistories(staying, histories, changes, toIsoDate(new Date())),
          },
        ),
      );
    };
    return {
      status: 'ready',
      portfolio: {
        investments,
        companies: groupByCompany(investments),
        histories,
        rates,
        ratesDate,
        isDemo: investments.some((investment) => investment.isDemo),
        importInvestments: (rows) => {
          const today = toIsoDate(new Date());
          return save(
            rows.map((row) => importedChange(row, today)),
            { removeDemo: true },
          );
        },
        updateInvestments: (items) => save(items.map(correction), { removeDemo: false }),
        addNewValue: (investment) =>
          save([{ investment, newValueFrom: investment.valuationDate }], { removeDemo: false }),
        loadDemo: () => save(demoInvestments().map(correction), { removeDemo: true }),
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
