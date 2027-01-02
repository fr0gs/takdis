import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store';

/** Encrypted by Android, so that it can't be turned off by changing a file. */
const KEY = 'fingerprint-lock';

export async function isLockOn(): Promise<boolean> {
  return (await getItemAsync(KEY)) !== null;
}

export async function saveLock(isOn: boolean): Promise<void> {
  await (isOn ? setItemAsync(KEY, 'on') : deleteItemAsync(KEY));
}
