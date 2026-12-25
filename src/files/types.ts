export interface CsvFile {
  name: string;
  text: string;
}

export const CSV_TYPE = 'text/csv';

/** Phones and spreadsheet apps disagree about what a CSV is, so accept every name they use. */
export const CSV_PICKER_TYPES = [
  CSV_TYPE,
  'text/comma-separated-values',
  'application/csv',
  'application/vnd.ms-excel',
  'text/plain',
];
