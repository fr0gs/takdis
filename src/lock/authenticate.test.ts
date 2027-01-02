import * as LocalAuthentication from 'expo-local-authentication';

import { authenticate, canAuthenticate } from './authenticate';

jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  authenticateAsync: jest.fn(),
  cancelAuthenticate: jest.fn(),
  getEnrolledLevelAsync: jest.fn(),
}));

const ask = jest.mocked(LocalAuthentication.authenticateAsync);

test.each(['user_cancel', 'lockout', 'not_available', 'unknown'] as const)(
  'stays locked on %s',
  async (error) => {
    ask.mockResolvedValue({ success: false, error });
    expect(await authenticate('Unlock')).toBe(false);
  },
);

test('opens for a fingerprint, and when the phone has no screen lock any more', async () => {
  ask.mockResolvedValue({ success: true });
  expect(await authenticate('Unlock')).toBe(true);
  ask.mockResolvedValue({ success: false, error: 'not_enrolled' });
  expect(await authenticate('Unlock')).toBe(true);
});

test('a PIN is enough, no screen lock is not', async () => {
  const level = jest.mocked(LocalAuthentication.getEnrolledLevelAsync);
  level.mockResolvedValue(1);
  expect(await canAuthenticate()).toBe(true);
  level.mockResolvedValue(0);
  expect(await canAuthenticate()).toBe(false);
});
