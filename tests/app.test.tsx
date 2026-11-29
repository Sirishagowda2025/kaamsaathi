// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App';

beforeEach(() => { cleanup(); localStorage.clear(); });

async function typeBooking(text: string) {
  const u = userEvent.setup();
  await u.type(screen.getByPlaceholderText(/Ramesh's house/i), text);
  await u.click(screen.getByRole('button', { name: /understand this/i }));
  return u;
}

describe('KaamSaathi UI flow (typed fallback; no microphone in jsdom)', () => {
  it('first launch shows editable sample data, and no voice support is reported honestly', () => {
    render(<App />);
    expect(screen.getAllByText(/Ramesh/).length).toBeGreaterThan(0);
    expect(screen.getByText(/isn’t supported in this browser/i)).toBeTruthy();
    expect(screen.getByText('₹1300')).toBeTruthy();
  });

  it('TEST 5 + 2 + 6: type → confirm → saved → survives reload', async () => {
    render(<App />);
    const u = await typeBooking('Tomorrow at 4 PM, fan repair at Kiran’s house');
    expect(screen.getByText('Please confirm this booking')).toBeTruthy();
    expect(screen.getByText('Kiran')).toBeTruthy();
    // nothing saved yet
    expect(JSON.parse(localStorage.getItem('kaamsaathi.bookings.v1')!).length).toBe(2);
    await u.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(JSON.parse(localStorage.getItem('kaamsaathi.bookings.v1')!).length).toBe(3);
    cleanup(); render(<App />);
    expect(screen.getAllByText(/Kiran/).length).toBeGreaterThan(0);
  });

  it('TEST 3: cancel does not save', async () => {
    render(<App />);
    const u = await typeBooking('Tomorrow at 4 PM, fan repair at Kiran’s house');
    await u.click(screen.getByRole('button', { name: /cancel/i }));
    expect(JSON.parse(localStorage.getItem('kaamsaathi.bookings.v1')!).length).toBe(2);
  });

  it('TEST 4: incomplete input is blocked and missing fields are named', async () => {
    render(<App />);
    const u = await typeBooking('Tomorrow I have a repair');
    expect(screen.getByText(/Missing: customer name, type of work, time/i)).toBeTruthy();
    await u.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/customer/i);
    expect(JSON.parse(localStorage.getItem('kaamsaathi.bookings.v1')!).length).toBe(2);
  });

  it('TEST 7: marking a payment received updates the dashboard total', async () => {
    render(<App />);
    const u = userEvent.setup();
    await u.click(screen.getByRole('button', { name: /payments/i }));
    const row = screen.getAllByRole('listitem').find(li => li.textContent?.includes('Ramesh'))!;
    await u.click(within(row).getByRole('button', { name: /mark received/i }));
    await u.click(screen.getByRole('button', { name: /home/i }));
    expect(screen.getByText('₹500')).toBeTruthy();
  });
});
