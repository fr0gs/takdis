/** Forgets it when the page closes. The web only exists for tests. */
let saved = false;

export async function isLockOn(): Promise<boolean> {
  return saved;
}

export async function saveLock(isOn: boolean): Promise<void> {
  saved = isOn;
}
