import { getDocumentAsync } from 'expo-document-picker';

import { CSV_PICKER_TYPES, CSV_TYPE, type CsvFile } from './types';

export const canShare = false;

export async function pickCsv(): Promise<CsvFile | null> {
  const result = await getDocumentAsync({ type: ['.csv', ...CSV_PICKER_TYPES], base64: false });
  const file = result.canceled ? undefined : result.assets[0]?.file;
  return file ? { name: file.name, text: await file.text() } : null;
}

export async function saveCsv({ name, text }: CsvFile): Promise<boolean> {
  const url = URL.createObjectURL(new Blob([text], { type: CSV_TYPE }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
  return true;
}

export async function shareCsv(): Promise<void> {
  throw new Error('Sharing only works in the Android app.');
}
