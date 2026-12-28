import type { NewsServer } from './server';

/** Forgets it when the page closes. The web only exists for tests. */
let saved: NewsServer | null = null;

export async function getNewsServer(): Promise<NewsServer | null> {
  return saved;
}

export async function saveNewsServer(server: NewsServer): Promise<void> {
  saved = server;
}

export async function deleteNewsServer(): Promise<void> {
  saved = null;
}
