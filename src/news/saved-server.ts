import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store';

import type { NewsServer } from './server';

/** Encrypted by Android, and not in the database: the secret is never part of an export. */
const KEY = 'news-server';

export async function getNewsServer(): Promise<NewsServer | null> {
  const saved = await getItemAsync(KEY);
  return saved ? (JSON.parse(saved) as NewsServer) : null;
}

export async function saveNewsServer(server: NewsServer): Promise<void> {
  await setItemAsync(KEY, JSON.stringify(server));
}

export async function deleteNewsServer(): Promise<void> {
  await deleteItemAsync(KEY);
}
