import { linkHost, parseLink } from './links';

test.each([
  ['', ''],
  ['   ', ''],
  ['https://example.com', 'https://example.com'],
  ['  http://example.com/a?b=1,2#c  ', 'http://example.com/a?b=1,2#c'],
  ['HTTPS://Example.com/Path', 'https://Example.com/Path'],
  ['example.com', 'https://example.com'],
  ['www.example.co.uk/pitch/acme', 'https://www.example.co.uk/pitch/acme'],
  ['example.com:8080', 'https://example.com:8080'],
  ['https://café.example', 'https://café.example'],
])('reads %p as %p', (text, url) => {
  expect(parseLink(text)).toEqual({ ok: true, url });
});

test.each([
  'acme',
  'n/a',
  'https://',
  'https://example',
  'not a link.com',
  'https://example.com/a page',
  'javascript:alert(1)',
  'mailto:someone@example.com',
  'intent://example.com',
  'file:///etc/hosts',
  '//example.com',
  'https://someone@example.com',
])('refuses %p', (text) => {
  expect(parseLink(text)).toEqual({ ok: false, reason: expect.stringContaining('not a web address') });
});

test.each([
  ['https://www.example.com/pitch/acme?ref=1', 'example.com'],
  ['http://shop.example.com:8080', 'shop.example.com:8080'],
])('shows %p as %p', (url, host) => {
  expect(linkHost(url)).toBe(host);
});
