import { parseCsv, stringifyCsv } from './csv';

const cells = (text: string) => {
  const parsed = parseCsv(text);
  return parsed.ok ? parsed.rows.map((row) => row.cells) : parsed.error;
};

test('reads commas, semicolons and tabs', () => {
  const expected = [
    ['a', 'b'],
    ['1', '2'],
  ];
  expect(cells('a,b\n1,2')).toEqual(expected);
  expect(cells('a;b\r\n1;2\r\n')).toEqual(expected);
  expect(cells('a\tb\r1\t2')).toEqual(expected);
});

test('reads quotes, escaped quotes and line breaks inside quotes', () => {
  expect(cells('name,note\n"Smith, ""Jo""","two\nlines"')).toEqual([
    ['name', 'note'],
    ['Smith, "Jo"', 'two\nlines'],
  ]);
});

test('reports the line of each row as an editor shows it', () => {
  const parsed = parseCsv('\ufeff\n\na,b\n\n"x\ny",1\n\nz,2\n');
  expect(parsed.ok && parsed.rows.map((row) => row.line)).toEqual([3, 5, 8]);
});

test('explains a quote that is never closed', () => {
  expect(cells('a,b\n1,"2\n3,4')).toContain('Line 2');
});

test('what is written can be read back', () => {
  const rows = [
    ['name', 'note'],
    ['Café, "Ltd"', 'a;b'],
    ['', 'two\nlines'],
  ];
  expect(cells(stringifyCsv(rows))).toEqual(rows);
});
