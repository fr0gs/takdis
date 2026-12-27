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

export type ParsedServer =
  | { ok: true; server: NewsServer }
  | { ok: false; errors: { url?: string; secret?: string } };

export function parseNewsServer(address: string, secretText: string): ParsedServer {
  const typed = address.trim().replace(/\/+$/, '');
  const secret = secretText.trim();
  const errors: { url?: string; secret?: string } = {};

  const link = parseLink(typed);
  let url = '';
  if (THIS_COMPUTER.test(typed)) url = typed;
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
