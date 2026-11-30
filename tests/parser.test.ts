import { describe, it, expect } from 'vitest';
import { parseBooking, parseYesNo, toISO } from '../src/lib/parser';
import { validate } from '../src/lib/store';

const NOW = new Date(2026, 10, 29, 9, 0); // Sun 29 Nov 2026, local
const TOMORROW = '2026-11-30';

describe('parseBooking', () => {
  it('TEST 1: English voice booking', () => {
    const r = parseBooking("Tomorrow at 10 AM, AC repair at Ramesh's house.", NOW);
    expect(r.draft).toMatchObject({ customer: 'Ramesh', service: 'AC Repair', date: TOMORROW, time: '10:00' });
    expect(r.missing).toEqual([]);
  });
  it('spec example sentence', () => {
    const r = parseBooking("Tomorrow at 10 AM, I have an AC repair booking at Ramesh's house.", NOW);
    expect(r.draft).toMatchObject({ customer: 'Ramesh', service: 'AC Repair', time: '10:00' });
  });
  it('"book ... for Ramesh" phrasing', () => {
    const r = parseBooking('Tomorrow at 10 AM, book an AC repair for Ramesh.', NOW);
    expect(r.draft).toMatchObject({ customer: 'Ramesh', service: 'AC Repair', time: '10:00' });
  });
  it('real Chrome transcript without apostrophe-s', () => {
    const r = parseBooking('tomorrow at 10:00 a.m. AC repair at Ramesh house', NOW);
    expect(r.draft).toMatchObject({ customer: 'Ramesh', service: 'AC Repair', date: TOMORROW, time: '10:00' });
    expect(r.missing).toEqual([]);
  });
  it('does not take filler words as a name', () => {
    expect(parseBooking('tomorrow 10 AM AC repair at the house', NOW).draft.customer).toBeUndefined();
    expect(parseBooking('tomorrow 10 AM AC repair at my home', NOW).draft.customer).toBeUndefined();
  });
  it('Hindi (romanised)', () => {
    const r = parseBooking('Kal subah 10 baje Ramesh ke ghar AC repair ka appointment hai.', NOW);
    expect(r.draft).toMatchObject({ customer: 'Ramesh', service: 'AC Repair', date: TOMORROW, time: '10:00' });
  });
  it('Kannada (romanised)', () => {
    const r = parseBooking('Naale beligge 10 gante Ramesh manege AC repair ge hogbeku.', NOW);
    expect(r.draft).toMatchObject({ customer: 'Ramesh', service: 'AC Repair', date: TOMORROW, time: '10:00' });
  });
  it('TEST 4: incomplete booking asks for customer, service and time', () => {
    const r = parseBooking('Tomorrow I have a repair.', NOW);
    expect(r.missing).toEqual(['customer', 'service', 'time']);
    expect(r.draft.date).toBe(TOMORROW);
  });
  it('PM, minutes and amount', () => {
    const r = parseBooking('Day after tomorrow 5:30 PM plumbing for Suresh, he owes 500 rupees', NOW);
    expect(r.draft).toMatchObject({ customer: 'Suresh', service: 'Plumbing', date: '2026-12-01', time: '17:30', amount: 500 });
  });
  it('"10 in the morning" and ₹ amount', () => {
    const r = parseBooking('Today 10 in the morning fan repair at Kiran’s house ₹1,200', NOW);
    expect(r.draft).toMatchObject({ customer: 'Kiran', service: 'Electrical', date: '2026-11-29', time: '10:00', amount: 1200 });
  });
  it('explicit date, rolls to next year if passed', () => {
    expect(parseBooking('5 December 2 PM AC repair for Asha', NOW).draft.date).toBe('2026-12-05');
    expect(parseBooking('3 Nov 2 PM AC repair for Asha', NOW).draft.date).toBe('2027-11-03');
  });
  it('flags an assumed AM/PM instead of hiding it', () => {
    const r = parseBooking('Tomorrow at 3 AC repair for Ramesh', NOW);
    expect(r.draft.time).toBe('15:00');
    expect(r.assumptions.join()).toMatch(/assumed PM/);
  });
  it('does not invent a customer from noise', () => {
    expect(parseBooking('um the AC is broken', NOW).draft.customer).toBeUndefined();
  });
  it('address extraction', () => {
    expect(parseBooking('Tomorrow 10 AM AC repair for Ramesh in Rajajinagar layout', NOW).draft.address).toBe('Rajajinagar Layout');
  });
});

describe('yes / no', () => {
  it('TEST 2: yes', () => expect(parseYesNo('Yes, save it.')).toBe('yes'));
  it('TEST 3: no', () => expect(parseYesNo('No, cancel.')).toBe('no'));
  it('Hindi / Kannada', () => { expect(parseYesNo('haan')).toBe('yes'); expect(parseYesNo('nahi')).toBe('no'); expect(parseYesNo('houdu')).toBe('yes'); });
  it('unclear stays unknown', () => expect(parseYesNo('maybe tomorrow')).toBe('unknown'));
});

describe('validate', () => {
  it('rejects incomplete drafts', () => expect(validate({ customer: 'A' })).toMatch(/type of work/));
  it('accepts complete drafts', () => expect(validate({ customer: 'A', service: 'Plumbing', date: toISO(NOW), time: '10:00' })).toBeNull());
});
