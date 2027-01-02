/** A browser dialog takes the place of the fingerprint. The web only exists for tests. */
export async function canAuthenticate(): Promise<boolean> {
  return true;
}

export async function authenticate(reason: string): Promise<boolean> {
  return window.confirm(reason);
}
