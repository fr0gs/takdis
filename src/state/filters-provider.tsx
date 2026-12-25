import { createContext, use, useMemo, useState, type PropsWithChildren } from 'react';

import { NO_FILTERS, type Filters } from '@/portfolio/filters';

interface FiltersState {
  filters: Filters;
  setFilters: (filters: Filters) => void;
}

const FiltersContext = createContext<FiltersState | null>(null);

/** Shared by the list and the filters screen. Starts empty every time the app opens. */
export function FiltersProvider({ children }: PropsWithChildren) {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const state = useMemo(() => ({ filters, setFilters }), [filters]);
  return <FiltersContext value={state}>{children}</FiltersContext>;
}

export function useFilters(): FiltersState {
  const state = use(FiltersContext);
  if (!state) throw new Error('FiltersProvider is missing.');
  return state;
}
