import { openDatabaseAsync } from 'expo-sqlite';

import { createSqliteStorage } from './sqlite';
import type { PortfolioStorage } from './types';

export const storage: PortfolioStorage = createSqliteStorage(() =>
  openDatabaseAsync('portfolio.db'),
);
