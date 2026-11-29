import type { Booking, Draft } from '../types';
import { toISO } from './parser';

const KEY = 'kaamsaathi.bookings.v1';
const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return toISO(d); };

/** Editable sample records for first launch — not real customers. */
export function sampleData(): Booking[] {
  const now = new Date().toISOString();
  return [
    { id: 's1', customer: 'Ramesh', service: 'AC Repair', date: day(1), time: '10:00', amount: 800, paid: false, completed: false, sample: true, createdAt: now },
    { id: 's2', customer: 'Suresh', service: 'Plumbing', date: day(1), time: '14:00', amount: 500, paid: false, completed: false, sample: true, createdAt: now },
  ];
}

export function load(): Booking[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) { const s = sampleData(); save(s); return s; }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return sampleData(); }
}

export function save(list: Booking[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage full or blocked: app keeps working in memory */ }
}

export function reset(): Booking[] { const s = sampleData(); save(s); return s; }
export function clearAll(): Booking[] { save([]); return []; }

export function newBooking(d: Draft): Booking {
  return { ...d, id: crypto.randomUUID?.() ?? String(Date.now()), paid: false, completed: false, createdAt: new Date().toISOString() };
}

export const byTime = (a: Booking, b: Booking) => (a.date + a.time).localeCompare(b.date + b.time);

/** Returns an error message, or null when the draft is complete and valid. */
export function validate(d: Partial<Draft>): string | null {
  if (!d.customer?.trim()) return "Please enter the customer's name.";
  if (!d.service?.trim()) return 'Please choose the type of work.';
  if (!d.date || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return 'Please choose a date.';
  if (!d.time || !/^\d{2}:\d{2}$/.test(d.time)) return 'Please choose a time.';
  if (d.amount !== undefined && (!Number.isFinite(d.amount) || d.amount < 0)) return 'Amount must be a positive number.';
  return null;
}
