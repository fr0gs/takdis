import { parseLink } from '@/portfolio/links';

/** The owner's own news server. See `server/README.md`. */
export interface NewsServer {
  /** Without a slash at the end. */
  url: string;
  /** Lets the app in. The server encrypts what it saves with it. */
  secret: string;
}

/** The server refuses to start with a shorter one. */
const MIN_SECRET_LENGTH = 32;

/** This computer, seen from a browser, from a phone with `adb reverse`, and from an emulator. */
const THIS_COMPUTER = /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?$/;

/** A computer on the same home network. Only while developing: this crosses the Wi-Fi unencrypted. */
const HOME_NETWORK =
  /^http:\/\/(192\.168|10\.\d{1,3}|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}(:\d+)?$/;

export type ParsedServer =
  | { ok: true; server: NewsServer }
  | { ok: false; errors: { url?: string; secret?: string } };

export function parseNewsServer(
  address: string,
  secretText: string,
  isDevelopment: boolean = __DEV__,
): ParsedServer {
  const typed = address.trim().replace(/\/+$/, '');
  const secret = secretText.trim();
  const errors: { url?: string; secret?: string } = {};

  const link = parseLink(typed);
  let url = '';
  if (THIS_COMPUTER.test(typed) || (isDevelopment && HOME_NETWORK.test(typed))) url = typed;
  else if (!typed) errors.url = 'Fill in the address of your news server.';
  else if (!link.ok) errors.url = link.reason;
  // The secret and the names of the companies would be readable on the way.
  else if (!link.url.startsWith('https://')) errors.url = 'The address has to start with https://.';
  else url = link.url;

  if (secret.length < MIN_SECRET_LENGTH) {
    errors.secret = `The secret has at least ${MIN_SECRET_LENGTH} characters.`;
  }
  return errors.url || errors.secret ? { ok: false, errors } : { ok: true, server: { url, secret } };
}
