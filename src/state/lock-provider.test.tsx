import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { AppState, Text, type AppStateStatus } from 'react-native';

import { LockCover } from '@/components/lock-cover';
import { authenticate, canAuthenticate } from '@/lock/authenticate';
import { isLockOn, saveLock } from '@/lock/saved-lock';

import { GRACE_MS, LockProvider, useLock } from './lock-provider';

jest.mock('@/lock/authenticate', () => ({ authenticate: jest.fn(), canAuthenticate: jest.fn() }));
jest.mock('@/lock/saved-lock', () => ({ isLockOn: jest.fn(), saveLock: jest.fn() }));

const ask = jest.mocked(authenticate);
const listeners = new Set<(state: AppStateStatus) => void>();
let now: number;
let change: (isOn: boolean) => Promise<void>;
let mounts: number;

const changeTo = (state: AppStateStatus) =>
  act(async () => listeners.forEach((listener) => listener(state)));

async function leaveFor(time: number) {
  await changeTo('background');
  now += time;
  await changeTo('active');
}

function Investments() {
  const lock = useLock();
  useEffect(() => {
    change = lock.change;
  });
  return (
    <Text
      ref={() => {
        mounts++;
      }}
    >{`Investments, lock ${lock.isOn ? 'on' : 'off'}`}</Text>
  );
}

const start = () =>
  render(
    <LockProvider>
      <Investments />
    </LockProvider>,
  );

// React Native loads its components when they are first used. Without a cache, as on GitHub, compiling
// those of the lock screen takes longer than one test may.
beforeAll(async () => {
  await render(<LockCover isLocked onUnlocked={() => {}} />);
}, 60_000);

beforeEach(() => {
  jest.resetAllMocks();
  listeners.clear();
  now = 1_000_000;
  mounts = 0;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    listeners.add(listener);
    return { remove: () => listeners.delete(listener) } as never;
  });
  jest.mocked(isLockOn).mockResolvedValue(true);
  jest.mocked(saveLock).mockResolvedValue();
  jest.mocked(canAuthenticate).mockResolvedValue(true);
  ask.mockResolvedValue(true);
});

afterEach(() => jest.restoreAllMocks());

test('opens without asking while the lock is off, however long the app was away', async () => {
  jest.mocked(isLockOn).mockResolvedValue(false);
  await start();
  expect(await screen.findByText('Investments, lock off')).toBeTruthy();
  await leaveFor(GRACE_MS * 10);
  expect(screen.queryByText('Kogu is locked')).toBeNull();
  expect(ask).not.toHaveBeenCalled();
});

test('shows nothing until the fingerprint is accepted, and can ask again', async () => {
  ask.mockResolvedValueOnce(false);
  await start();
  expect(await screen.findByText('Kogu is locked')).toBeTruthy();
  expect(mounts).toBe(0);
  await fireEvent.press(screen.getByRole('button', { name: 'Unlock' }));
  expect(await screen.findByText('Investments, lock on')).toBeTruthy();
  expect(screen.queryByText('Kogu is locked')).toBeNull();
  expect(ask).toHaveBeenCalledTimes(2);
});

test('asks when the setting can’t be read', async () => {
  jest.mocked(isLockOn).mockRejectedValue(new Error('broken'));
  ask.mockResolvedValue(false);
  await start();
  expect(await screen.findByText('Kogu is locked')).toBeTruthy();
});

test.each([
  ['a short time away', GRACE_MS - 1, false],
  ['a minute away', GRACE_MS, true],
  ['the clock being set back', -GRACE_MS, true],
])('after %s', async (_name, time, isLocked) => {
  await start();
  await screen.findByText('Investments, lock on');
  ask.mockResolvedValue(false);
  await leaveFor(time);
  expect(screen.queryByText('Kogu is locked') !== null).toBe(isLocked);
  expect(ask).toHaveBeenCalledTimes(isLocked ? 2 : 1);
});

test('stays open when a slow PIN is accepted before the app is active again', async () => {
  let accept: (ok: boolean) => void = () => {};
  ask.mockReturnValueOnce(new Promise((resolve) => (accept = resolve)));
  await start();
  await screen.findByText('Kogu is locked');
  await changeTo('background');
  now += GRACE_MS * 2;
  await act(async () => accept(true));
  await changeTo('active');
  expect(screen.queryByText('Kogu is locked')).toBeNull();
});

test('only a fingerprint turns it on or off', async () => {
  await start();
  await screen.findByText('Investments, lock on');
  ask.mockResolvedValueOnce(false);
  await act(() => change(false));
  expect(saveLock).not.toHaveBeenCalled();
  expect(screen.getByText('Investments, lock on')).toBeTruthy();
  await act(() => change(false));
  expect(saveLock).toHaveBeenLastCalledWith(false);
  expect(screen.getByText('Investments, lock off')).toBeTruthy();
  await act(() => change(true));
  expect(saveLock).toHaveBeenLastCalledWith(true);
});

test('can’t be turned on without a screen lock on the phone', async () => {
  jest.mocked(isLockOn).mockResolvedValue(false);
  jest.mocked(canAuthenticate).mockResolvedValue(false);
  await start();
  await screen.findByText('Investments, lock off');
  await expect(change(true)).rejects.toThrow('Add a fingerprint or a PIN');
  expect(ask).not.toHaveBeenCalled();
});
