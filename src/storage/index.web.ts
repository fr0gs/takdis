import { createMemoryStorage } from './memory';
import type { PortfolioStorage } from './types';

export const storage: PortfolioStorage = createMemoryStorage();
