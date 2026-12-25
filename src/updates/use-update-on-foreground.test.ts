import { act, renderHook } from '@testing-library/react-native';
import * as Updates from 'expo-updates';
import { AppState, type AppStateStatus } from 'react-native';

import { useUpdateOnForeground } from './use-update-on-foreground';

jest.mock('expo-updates', () => ({
  isEnabled: true,
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
}));

const check = jest.mocked(Updates.checkForUpdateAsync);
const fetchUpdate = jest.mocked(Updates.fetchUpdateAsync);
let changeTo: (state: AppStateStatus) => Promise<void>;

beforeEach(() => {
  jest.clearAllMocks();
  check.mockResolvedValue({ isAvailable: true } as Updates.UpdateCheckResult);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    changeTo = async (state) => act(async () => listener(state));
    return { remove: jest.fn() } as never;
  });
});

test('downloads an update when the app comes back from the background', async () => {
  await renderHook(() => useUpdateOnForeground(true));
  expect(check).not.toHaveBeenCalled();
  await changeTo('background');
  await changeTo('active');
  expect(check).toHaveBeenCalledTimes(1);
  expect(fetchUpdate).toHaveBeenCalledTimes(1);
});

test('ignores short interruptions, such as the notification shade', async () => {
  await renderHook(() => useUpdateOnForeground(true));
  await changeTo('inactive');
  await changeTo('active');
  expect(check).not.toHaveBeenCalled();
});

test('tries again next time when the phone is offline', async () => {
  check.mockRejectedValueOnce(new Error('offline'));
  await renderHook(() => useUpdateOnForeground(true));
  for (const state of ['background', 'active', 'background', 'active'] as const) {
    await changeTo(state);
  }
  expect(check).toHaveBeenCalledTimes(2);
  expect(fetchUpdate).toHaveBeenCalledTimes(1);
});

test('does nothing in a development build', async () => {
  await renderHook(() => useUpdateOnForeground());
  expect(AppState.addEventListener).not.toHaveBeenCalled();
});
