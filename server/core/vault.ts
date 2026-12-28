/**
 * Encrypts the text that the server stores, with a key made from the shared secret. Uses Web Crypto,
 * which Node, Cloudflare Workers and Cloud Functions all have.
 */
export interface Vault {
  encrypt(text: string): Promise<string>;
  /** Null when the text wasn't made with this secret, or was changed since. */
  decrypt(text: string): Promise<string | null>;
  /** Takes the same time for every wrong guess. */
  isSecret(guess: string): Promise<boolean>;
}

/**
 * The key is derived without a slow password hash, which would not fit in the 10 ms that a free
 * Cloudflare Worker gets. So the secret has to be long and random: `openssl rand -hex 32`.
 */
export const MIN_SECRET_LENGTH = 32;

const VERSION = 'v1';
const bytes = (text: string) => new TextEncoder().encode(text);

function toBase64(data: Uint8Array): string {
  let binary = '';
  // In parts, because all at once is too many arguments for a large file.
  for (let at = 0; at < data.length; at += 8192) {
    binary += String.fromCharCode(...data.subarray(at, at + 8192));
  }
  return btoa(binary);
}

const fromBase64 = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

export async function createVault(secret: string): Promise<Vault> {
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`The shared secret needs at least ${MIN_SECRET_LENGTH} characters.`);
  }
  const material = await crypto.subtle.importKey('raw', bytes(secret), 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: bytes('portfolio news file') },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  const digest = async (text: string) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(text)));
  const expected = await digest(secret);

  return {
    async encrypt(text) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes(text));
      return [VERSION, toBase64(iv), toBase64(new Uint8Array(data))].join('.');
    },
    async decrypt(text) {
      const [version, iv, data] = text.trim().split('.');
      if (version !== VERSION || !iv || !data) return null;
      try {
        const algorithm = { name: 'AES-GCM', iv: fromBase64(iv) };
        return new TextDecoder().decode(await crypto.subtle.decrypt(algorithm, key, fromBase64(data)));
      } catch {
        return null;
      }
    },
    async isSecret(guess) {
      const actual = await digest(guess);
      return expected.reduce((difference, byte, at) => difference | (byte ^ actual[at]!), 0) === 0;
    },
  };
}
