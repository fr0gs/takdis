import { parseNewsServer } from './server';

const SECRET = 'an-invented-secret-for-the-tests-0123456789';

test.each([
  ['https://news.example/', 'https://news.example'],
  [' news.example ', 'https://news.example'],
  ['https://region.host.example/news', 'https://region.host.example/news'],
  ['http://localhost:8787', 'http://localhost:8787'],
  ['http://10.0.2.2:8787/', 'http://10.0.2.2:8787'],
])('accepts %s', (address, url) => {
  expect(parseNewsServer(address, ` ${SECRET}\n`)).toEqual({ ok: true, server: { url, secret: SECRET } });
});

test.each([
  ['', 'Fill in the address of your news server.'],
  ['http://news.example', 'The address has to start with https://.'],
  ['http://localhost.example', 'The address has to start with https://.'],
  ['soon', '"soon" is not a web address. Use one like https://example.com.'],
])('refuses the address "%s"', (address, url) => {
  expect(parseNewsServer(address, SECRET)).toEqual({ ok: false, errors: { url } });
});

test.each(['http://192.168.1.20:8787', 'http://10.1.2.3:8787', 'http://172.16.0.5'])(
  'accepts %s on the home network, but only while developing',
  (url) => {
    expect(parseNewsServer(url, SECRET, true)).toEqual({ ok: true, server: { url, secret: SECRET } });
    expect(parseNewsServer(url, SECRET, false)).toEqual({
      ok: false,
      errors: { url: 'The address has to start with https://.' },
    });
  },
);

test.each(['http://172.32.0.5', 'http://8.8.8.8:8787', 'http://192.168.1.20.example'])(
  'refuses %s while developing too',
  (url) => {
    expect(parseNewsServer(url, SECRET, true).ok).toBe(false);
  },
);

test('refuses a secret that the server would refuse too', () => {
  expect(parseNewsServer('news.example', 'short')).toEqual({
    ok: false,
    errors: { secret: 'The secret has at least 32 characters.' },
  });
});
