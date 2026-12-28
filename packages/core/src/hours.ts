/**
 * Opening hours are typed by the owner as plain text. Search engines need them in a fixed form, so they are passed on
 * only when the whole text is understood, e.g. "Daily 8:00 AM – 6:00 PM" or "Mon–Fri 8 AM – 6 PM; Sat, Sun 9 AM – 5 PM".
 * Anything else (seasons, exceptions, remarks) returns null: the page still shows the text, nothing is guessed.
 */
export interface OpeningHoursSpec { dayOfWeek: string[]; opens: string; closes: string }

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const dayIndex = (s: string) => (/^[a-z]{3,}$/i.test(s) ? DAYS.findIndex((d) => d.toLowerCase().startsWith(s.toLowerCase().replace(/^(tues|thur|thurs)$/i, (x) => x.slice(0, 3)))) : -1);

function parseDays(s: string): string[] | null {
  if (/^(daily|every day|7 days a week)$/i.test(s)) return DAYS;
  const out: string[] = [];
  for (const part of s.split(/\s*(?:,|&|\band\b)\s*/i)) {
    const [a, b, more] = part.split(/\s*(?:-|\bto\b)\s*/i).map(dayIndex);
    if (a === undefined || a < 0 || more !== undefined || (b !== undefined && b < 0)) return null;
    for (let i = a; ; i = (i + 1) % 7) {
      out.push(DAYS[i]!);
      if (b === undefined || i === b) break;
    }
  }
  return new Set(out).size === out.length ? out : null;
}

function parseTime(s: string): string | null {
  const m = /^(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?m\.?$/i.exec(s);
  if (!m || +m[1]! < 1 || +m[1]! > 12) return null;
  return `${String((+m[1]! % 12) + (m[3]!.toLowerCase() === 'p' ? 12 : 0)).padStart(2, '0')}:${m[2] ?? '00'}`;
}

export function parseOpeningHours(text: string): OpeningHoursSpec[] | null {
  const out: OpeningHoursSpec[] = [];
  for (const seg of text.replace(/[–—]/g, '-').split(/[;\n]/).map((s) => s.trim()).filter(Boolean)) {
    const m = /^(\D+?):?\s+(\d\S*(?:\s*[ap]\.?m\.?)?)\s*(?:-|\bto\b)\s*(\d.*)$/i.exec(seg);
    const days = m && parseDays(m[1]!.trim());
    const opens = m && parseTime(m[2]!.trim());
    const closes = m && parseTime(m[3]!.trim());
    if (!days || !opens || !closes || opens >= closes) return null;
    out.push({ dayOfWeek: days, opens, closes });
  }
  const all = out.flatMap((o) => o.dayOfWeek);
  return out.length && new Set(all).size === all.length ? out : null;
}
