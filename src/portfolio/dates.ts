export type ParsedDate = { ok: true; value: string } | { ok: false; reason: string };

const FORMATS = 'Use YYYY-MM-DD or DD/MM/YYYY.';

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

export function toIsoDate(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Accepts `2024-03-15` and day-first `15/03/2024`, `15.03.2024` or `15-03-2024`. */
export function parseDate(input: string): ParsedDate {
  const text = input.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  const dayFirst = /^(\d{1,2})([/.-])(\d{1,2})\2(\d{4})$/.exec(text);
  if (!iso && !dayFirst) return { ok: false, reason: `"${text}" is not a date. ${FORMATS}` };

  const [year, month, day] = iso
    ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : [Number(dayFirst![4]), Number(dayFirst![3]), Number(dayFirst![1])];

  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || year < 1900) {
    const hint = dayFirst && month > 12 && day <= 12 ? ' It looks like month/day/year.' : '';
    return { ok: false, reason: `"${text}" is not a real date.${hint} ${FORMATS}` };
  }
  return { ok: true, value: `${pad(year, 4)}-${pad(month)}-${pad(day)}` };
}
