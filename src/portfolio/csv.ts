export interface CsvRow {
  /** Line in the file where the row starts, counting from 1, as a text editor shows it. */
  line: number;
  cells: string[];
}

export type CsvResult = { ok: true; rows: CsvRow[] } | { ok: false; error: string };

const DELIMITERS = [',', ';', '\t'] as const;

function detectDelimiter(text: string): string {
  const header = /^[^\r\n]*/.exec(text)?.[0] ?? '';
  const count = (delimiter: string) => header.split(delimiter).length;
  return DELIMITERS.reduce((best, next) => (count(next) > count(best) ? next : best));
}

/** Parses comma, semicolon or tab separated text, with quotes. Blank lines are skipped. */
export function parseCsv(input: string): CsvResult {
  const text = input.replace(/^\ufeff/, '').replace(/^(?:[ \t]*\r?\n)+/, '');
  const skippedLines = input.slice(0, input.length - text.length).split('\n').length - 1;
  const delimiter = detectDelimiter(text);

  const rows: CsvRow[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = skippedLines + 1;
  let rowLine = line;
  let quoteLine = line;

  const endCell = () => {
    cells.push(cell.trim());
    cell = '';
  };
  const endRow = () => {
    endCell();
    if (cells.some((value) => value !== '')) rows.push({ line: rowLine, cells });
    cells = [];
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        if (char === '\n') line++;
        cell += char;
      }
    } else if (char === '"' && cell.trim() === '') {
      cell = '';
      quoted = true;
      quoteLine = line;
    } else if (char === delimiter) {
      endCell();
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      endRow();
      line++;
      rowLine = line;
    } else {
      cell += char;
    }
  }

  if (quoted) {
    return { ok: false, error: `Line ${quoteLine} opens a quote (") that is never closed.` };
  }
  endRow();
  return { ok: true, rows };
}

export function stringifyCsv(rows: readonly (readonly string[])[]): string {
  const quote = (cell: string) =>
    /[",;\t\r\n]|^\s|\s$/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;
  // The byte order mark makes Excel read accents correctly.
  return `\ufeff${rows.map((row) => row.map(quote).join(',')).join('\r\n')}\r\n`;
}
