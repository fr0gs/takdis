import {
  authenticateAsync,
  cancelAuthenticate,
  getEnrolledLevelAsync,
  SecurityLevel,
} from 'expo-local-authentication';

/** Whether the phone has a fingerprint, a face, or at least a PIN, pattern or password. */
export async function canAuthenticate(): Promise<boolean> {
  return (await getEnrolledLevelAsync()) !== SecurityLevel.NONE;
}

/**
 * Asks for the fingerprint. Android offers the phone's PIN, pattern or password as the other way,
 * so a wet finger or a broken sensor doesn't lock the owner out.
 */
export async function authenticate(reason: string): Promise<boolean> {
  // A request that Android dropped, because the app was just closing, would block this one.
  await cancelAuthenticate();
  const result = await authenticateAsync({ promptMessage: reason, requireConfirmation: false });
  // Without any screen lock there is nothing to ask for. Removing it takes the PIN, so only the
  // owner can have done that, and refusing would lock them out of their data for good.
  return result.success || result.error === 'not_enrolled';
}
