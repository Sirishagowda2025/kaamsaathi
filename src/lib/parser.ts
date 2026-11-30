import type { ParseResult } from '../types';

const SERVICES: [RegExp, string][] = [
  [/\b(a\.?c\.?|air ?con(ditioner)?|split|aircon)\b/i, 'AC Repair'],
  [/\b(plumb\w*|pipe\w*|tap|leak\w*|nal|tank|drain\w*|geyser)\b/i, 'Plumbing'],
  [/\b(electric\w*|wiring|wire|switch\w*|fan|bijli|light|inverter|mcb)\b/i, 'Electrical'],
  [/\b(fridge|refrigerator|washing ?machine|microwave|appliance|mixer|tv)\b/i, 'Appliance Repair'],
];

// words that look like names but are not
const STOP = new Set(['the', 'a', 'an', 'my', 'his', 'her', 'their', 'our', 'ac', 'repair', 'booking', 'tomorrow', 'today',
  'house', 'home', 'ghar', 'mane', 'manege', 'ke', 'ka', 'ki', 'for', 'at', 'with', 'customer', 'appointment', 'book',
  'service', 'morning', 'evening', 'shop', 'office', 'i', 'have', 'is', 'to', 'in', 'on', 'one', 'new', 'plumbing', 'electrical']);

const pad = (n: number) => String(n).padStart(2, '0');
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export function parseDate(t: string, now: Date, assumptions: string[]): string | undefined {
  if (/\b(day after tomorrow|parso|parson|naadidu|nadidu)\b/i.test(t)) return toISO(addDays(now, 2));
  if (/\b(tomorrow|naale|nale|naaleh|kal)\b/i.test(t)) {
    if (/\bkal\b/i.test(t) && !/\b(tomorrow|naale)\b/i.test(t)) assumptions.push('"kal" can mean yesterday or tomorrow — assumed tomorrow');
    return toISO(addDays(now, 1));
  }
  if (/\b(today|aaj|indu)\b/i.test(t)) return toISO(now);
  // 5 December / 5th Dec
  let m = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS.join('|')})[a-z]*\\b`, 'i'));
  let day: number | undefined, mon: number | undefined;
  if (m) { day = +m[1]; mon = MONTHS.indexOf(m[2].toLowerCase()); }
  else if ((m = t.match(new RegExp(`\\b(${MONTHS.join('|')})[a-z]*\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i')))) {
    mon = MONTHS.indexOf(m[1].toLowerCase()); day = +m[2];
  } else if ((m = t.match(/\b(\d{1,2})[/-](\d{1,2})\b/))) { day = +m[1]; mon = +m[2] - 1; }
  if (day === undefined || mon === undefined || day < 1 || day > 31 || mon < 0 || mon > 11) return undefined;
  let d = new Date(now.getFullYear(), mon, day);
  if (toISO(d) < toISO(now)) d = new Date(now.getFullYear() + 1, mon, day);
  return toISO(d);
}

export function parseTime(t: string, assumptions: string[]): string | undefined {
  // find the first number that is attached to a time marker (am/pm/baje/gante/o'clock) or "at N"
  const re = /(?:\bat\s+)?\b(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?|baje|gante|ghante|o'?clock|bje)?/gi;
  let best: RegExpExecArray | null = null, x: RegExpExecArray | null;
  while ((x = re.exec(t))) {
    const after = t.slice(x.index + x[0].length);
    const isTime = !!x[3] || /^at\s/i.test(x[0]) || !!x[2] || /^\s*(?:in the |in |ko )?(?:morning|afternoon|evening|night|subah|shaam|raat|beligge|sanje)/i.test(after);
    if (isTime && +x[1] <= 24) { best = x; break; }
  }
  if (!best) return undefined;
  let h = +best[1];
  const min = best[2] ? +best[2] : 0;
  if (min > 59 || h > 23) return undefined;
  const marker = (best[3] || '').toLowerCase().replace(/\./g, '');
  const morning = /\b(morning|subah|subha|savere|beligge|belagge|belige)\b/i.test(t);
  const evening = /\b(evening|afternoon|night|shaam|sham|raat|dopahar|sanje|rathri|madhyahna|mathyana)\b/i.test(t);
  if (marker === 'pm' || (evening && marker !== 'am')) { if (h < 12) h += 12; }
  else if (marker === 'am' || morning) { if (h === 12) h = 0; }
  else if (h <= 24 && h < 12) {
    // no am/pm hint: business-hours guess, flagged to the user
    if (h >= 1 && h <= 6) h += 12;
    assumptions.push(`No AM/PM heard — assumed ${h >= 12 ? 'PM' : 'AM'}`);
  }
  return `${pad(h)}:${pad(min)}`;
}

export function parseService(t: string): string | undefined {
  for (const [re, name] of SERVICES) if (re.test(t)) return name;
  return undefined;
}

export function parseCustomer(t: string): string | undefined {
  const pats = [
    /\b([a-z]+)['’]s\s+(?:house|home|place|shop|flat)\b/i,
    /\b([a-z]+)\s+(?:ke\s+ghar|ke\s+yahan|ke\s+yaha|manege|mane\s+ge|annana\s+mane)\b/i,
    /\b(?:for|with|customer|naam|name\s+is)\s+(?:mr\.?\s+|mrs\.?\s+|shri\s+)?([a-z]+)/i,
    /\bat\s+([a-z]+)['’]s\b/i,
    // speech engines often drop the apostrophe-s: "at Ramesh house", "Ramesh home"
    /\b([a-z]+)\s+(?:house|home|place|shop|flat|ghar|mane)\b/i,
  ];
  for (const p of pats) {
    const m = t.match(p);
    if (m && !STOP.has(m[1].toLowerCase()) && m[1].length > 1) return m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
  }
  return undefined;
}

export function parseAmount(t: string): number | undefined {
  const m = t.match(/(?:₹|rs\.?|inr)\s?(\d[\d,]*)|(\d[\d,]*)\s*(?:rupees|rupaye|rupayi|rs\b|ruppee\w*)/i);
  if (!m) return undefined;
  const v = parseInt((m[1] || m[2]).replace(/,/g, ''), 10);
  return Number.isFinite(v) && v > 0 ? v : undefined;
}

export function parseAddress(t: string): string | undefined {
  const m = t.match(/\b(?:in|at|near)\s+((?:[a-z]+\s+){0,2}(?:nagar|layout|road|colony|street|puram|pura|stage|block|cross))\b/i);
  return m ? m[1].replace(/\b\w/g, c => c.toUpperCase()) : undefined;
}

/** Rule-based extraction. Returns what it could find plus the fields still missing. Never guesses a customer or service. */
export function parseBooking(text: string, now: Date = new Date()): ParseResult {
  const t = text.replace(/\s+/g, ' ').trim();
  const assumptions: string[] = [];
  const draft = {
    customer: parseCustomer(t),
    service: parseService(t),
    date: parseDate(t, now, assumptions),
    time: parseTime(t, assumptions),
    address: parseAddress(t),
    amount: parseAmount(t),
  };
  const missing = (['customer', 'service', 'date', 'time'] as const).filter(k => !draft[k]);
  return { draft, missing, assumptions };
}

export type Intent = 'yes' | 'no' | 'unknown';
export function parseYesNo(text: string): Intent {
  const t = text.toLowerCase();
  if (/\b(no|nope|cancel|nahi|nahin|na|beda|illa|stop|don'?t)\b/.test(t)) return 'no';
  if (/\b(yes|yeah|yep|save|confirm|ok|okay|sure|haan|han|ha|sahi|theek|houdu|sari|aagali)\b/.test(t)) return 'yes';
  return 'unknown';
}

export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
}

export function formatDateLabel(iso: string, now: Date = new Date()): string {
  const t = toISO(now);
  if (iso === t) return 'Today';
  if (iso === toISO(addDays(now, 1))) return 'Tomorrow';
  const [y, mo, d] = iso.split('-').map(Number);
  return new Date(y, mo - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}
