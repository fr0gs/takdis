import { createServer, type IncomingMessage, type Server } from 'node:http';

import type { NewsApp } from '../core/app.ts';

const MAX_BODY = 1024 * 1024;

/** Null when it is too long. */
async function readBody(request: IncomingMessage): Promise<string | null> {
  const parts: Buffer[] = [];
  let size = 0;
  // Keeps the connection when it stops halfway, to be able to say what is wrong.
  const stream: AsyncIterable<Buffer> = request.iterator({ destroyOnReturn: false });
  for await (const part of stream) {
    size += part.length;
    if (size > MAX_BODY) return null;
    parts.push(part);
  }
  return Buffer.concat(parts).toString('utf8');
}

/** Turns Node's requests into standard ones. Cloudflare has those already. */
export function createHttpServer(app: NewsApp): Server {
  return createServer(async (incoming, outgoing) => {
    try {
      const body = await readBody(incoming);
      if (body === null) {
        outgoing.writeHead(413, { Connection: 'close' }).end();
        return;
      }
      const { method = 'GET', url = '/', headers } = incoming;
      const response = await app.handle(
        new Request(new URL(url, 'http://localhost'), {
          method,
          headers: { Authorization: headers.authorization ?? '' },
          body: method === 'GET' || method === 'HEAD' ? undefined : body,
        }),
      );
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(await response.text());
    } catch {
      if (!outgoing.headersSent) outgoing.writeHead(500);
      outgoing.end();
    }
  });
}
