import { formatCsvNumber, parseNumber, parseSmallDecimal } from './numbers';

const value = (text: string, decimal?: '.' | ',') => {
  const parsed = parseNumber(text, decimal);
  return parsed.kind === 'number' ? parsed.value : parsed.kind;
};

test.each([
  ['1.234,56', 1234.56],
  ['1,234.56', 1234.56],
  ['1.234.567,8', 1234567.8],
  ['1,234,567.8', 1234567.8],
  ['1.234.567', 1234567],
  ['1,234,567', 1234567],
  ['1 234,56', 1234.56],
  ['1\u00a0234.56', 1234.56],
  ['500', 500],
  ['99.5', 99.5],
  ['99,5', 99.5],
  ['0,125', 0.125],
  ['0.125', 0.125],
  ['.5', 0.5],
  ['1234,567', 1234.567],
  ['1234.5678', 1234.5678],
  ['-12.50', -12.5],
  [' 42 ', 42],
])('reads %s', (text, expected) => {
  expect(value(text)).toBe(expected);
});

test.each(['', 'abc', '£500', '12.34.56', '1,23.4', '1.2345,6', '1.234,5.6', '12.', '--5', '1e5'])(
  'rejects "%s"',
  (text) => {
    expect(value(text)).toBe('invalid');
  },
);

test('does not guess when a number could be read in two ways', () => {
  expect(parseNumber('1,234')).toEqual({ kind: 'ambiguous', asThousands: 1234, asDecimal: 1.234 });
  expect(parseNumber('12.500')).toEqual({ kind: 'ambiguous', asThousands: 12500, asDecimal: 12.5 });
});

test('uses the known decimal separator for numbers that could be read in two ways', () => {
  expect(value('1,234', '.')).toBe(1234);
  expect(value('1,234', ',')).toBe(1.234);
  expect(value('1.234', ',')).toBe(1234);
  expect(value('1.234', '.')).toBe(1.234);
});

test('reads exchange rates with a comma or a point', () => {
  expect(parseSmallDecimal('1.174')).toBe(1.174);
  expect(parseSmallDecimal('1,174')).toBe(1.174);
  expect(parseSmallDecimal('0,92')).toBe(0.92);
  expect(parseSmallDecimal('one')).toBeNull();
});

test('exported numbers can be read back without context', () => {
  for (const number of [0, 1, 1.5, 1.234, 12.345, 999.999, 1234.567, 0.001, 0.0000001, 1e9, 0.1 + 0.2]) {
    expect(value(formatCsvNumber(number))).toBeCloseTo(number, 12);
  }
});
