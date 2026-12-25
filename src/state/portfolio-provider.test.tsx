import { render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { createMemoryStorage } from '@/storage/memory';

import { PortfolioProvider, usePortfolioState } from './portfolio-provider';

const HOUR = 60 * 60 * 1000;
const fetched = { rates: { GBP: 1.2, USD: 0.9 }, date: '2026-03-02' };

function Pounds() {
  const state = usePortfolioState();
  return <Text>{state.status === 'ready' ? `GBP ${state.portfolio.rates.GBP}` : state.status}</Text>;
}

async function start(age: number | null) {
  const storage = createMemoryStorage();
  if (age !== null) {
    await storage.saveRates({
      rates: { GBP: 1.1, USD: 0.8 },
      date: '2026-03-01',
      fetchedAt: Date.now() - age,
    });
  }
  const fetchRates = jest.fn(async () => fetched);
  await render(
    <PortfolioProvider storage={storage} fetchRates={fetchRates}>
      <Pounds />
    </PortfolioProvider>,
  );
  return { storage, fetchRates };
}

test('uses saved rates for 24 hours without going online', async () => {
  const { fetchRates } = await start(23 * HOUR);
  expect(await screen.findByText('GBP 1.1')).toBeTruthy();
  expect(fetchRates).not.toHaveBeenCalled();
});

test.each([
  ['older than 24 hours', 25 * HOUR],
  ['missing', null],
])('fetches rates that are %s, and remembers when', async (_name, age) => {
  const before = Date.now();
  const { storage, fetchRates } = await start(age);
  expect(await screen.findByText('GBP 1.2')).toBeTruthy();
  expect(fetchRates).toHaveBeenCalledTimes(1);
  await waitFor(async () =>
    expect((await storage.getRates()).fetchedAt).toBeGreaterThanOrEqual(before),
  );
});
