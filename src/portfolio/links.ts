/** The links that the owner adds: to a company's website and to the page of a campaign. */

/** Only web pages, so that a link from a file can't open another app or run something. */
const WEB_ADDRESS = /^https?:\/\/[^\s/?#@:.]+(\.[^\s/?#@:.]+)+(:\d+)?([/?#]\S*)?$/;

export type ParsedLink = { ok: true; url: string } | { ok: false; reason: string };

/** An empty text is no link. `example.com` is taken as `https://example.com`. */
export function parseLink(text: string): ParsedLink {
  const typed = text.trim();
  if (!typed) return { ok: true, url: '' };
  // Android only knows the scheme in lower case.
  const url = /^https?:\/\//i.test(typed)
    ? typed.replace(/^https?/i, (scheme) => scheme.toLowerCase())
    : `https://${typed}`;
  if (WEB_ADDRESS.test(url)) return { ok: true, url };
  return { ok: false, reason: `"${typed}" is not a web address. Use one like https://example.com.` };
}

/** Where a link goes, short enough to show: `example.com`. */
export function linkHost(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/i, '').split(/[/?#]/)[0]!;
}
