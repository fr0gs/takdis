import { getDocumentAsync } from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

import { CSV_PICKER_TYPES, CSV_TYPE, type CsvFile } from './types';

export const canShare = true;

/** Returns null when nothing was chosen. */
export async function pickCsv(): Promise<CsvFile | null> {
  const result = await getDocumentAsync({ type: CSV_PICKER_TYPES, copyToCacheDirectory: true });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const copy = new File(asset.uri);
  try {
    return { name: asset.name, text: await copy.text() };
  } finally {
    // Don't leave a second copy of the investments behind.
    copy.delete();
  }
}

function isCancelled(error: unknown): boolean {
  const { code, message } = error as { code?: string; message?: string };
  return /cancell?ed/i.test(`${code} ${message}`);
}

/** Asks for a folder and writes the file there. Returns false when no folder was chosen. */
export async function saveCsv({ name, text }: CsvFile): Promise<boolean> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (isCancelled(error)) return false;
    throw error;
  }
  await folder.createFile(name, CSV_TYPE).write(text);
  return true;
}

/** Opens the share sheet. The app that receives the file may read it later, so it stays in cache. */
export async function shareCsv({ name, text }: CsvFile): Promise<void> {
  const folder = new Directory(Paths.cache, 'shared');
  if (folder.exists) folder.delete();
  folder.create();
  const file = new File(folder, name);
  await file.write(text);
  await shareAsync(file.uri, { mimeType: CSV_TYPE, dialogTitle: name });
}
