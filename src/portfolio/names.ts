import { normalizeText } from './companies';
import type { Status } from './types';

/** How a name in a file is compared: `Partially_Exited` and `partially exited` are the same. */
export const words = (text: string) => normalizeText(text.replace(/[_-]+/g, ' '));

export const STATUS_NAMES: Record<string, Status> = {
  '': 'active',
  active: 'active',
  'partially exited': 'partially_exited',
  'partial exit': 'partially_exited',
  exited: 'exited',
  exit: 'exited',
  'written off': 'written_off',
  'write off': 'written_off',
  failed: 'written_off',
};
