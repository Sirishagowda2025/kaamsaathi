import { useEffect, useMemo, useState } from 'react';
import { Home, CalendarCheck, IndianRupee, Trash2, Pencil, CheckCircle2, RotateCcw, MapPin, Clock } from 'lucide-react';
import type { Booking, Draft, Lang } from './types';
import { load, save, reset, clearAll, newBooking, byTime, validate } from './lib/store';
import { formatDateLabel, formatTime, toISO } from './lib/parser';
import VoiceBooking from './components/VoiceBooking';
import BookingForm from './components/BookingForm';

type Tab = 'home' | 'jobs' | 'payments';

function Row({ b, children }: { b: Booking; children?: React.ReactNode }) {
  return (
    <li className={'row-item' + (b.completed ? ' done' : '')}>
      <div className="row-main">
        <strong>{b.customer}</strong> · {b.service}
        <div className="meta"><Clock size={14} /> {formatDateLabel(b.date)}, {formatTime(b.time)}
          {b.address && <> · <MapPin size={14} /> {b.address}</>}</div>
        <div className="meta">
          {b.completed && <span className="chip chip-ok">Completed</span>}
          {b.amount ? <span className={'chip ' + (b.paid ? 'chip-ok' : 'chip-warn')}>₹{b.amount} {b.paid ? 'received' : 'pending'}</span> : null}
          {b.sample && <span className="chip">Sample</span>}
        </div>
      </div>
      <div className="row-actions">{children}</div>
    </li>
  );
}

export default function App() {
  const [bookings, setBookings] = useState<Booking[]>(() => load());
  const [tab, setTab] = useState<Tab>('home');
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('kaamsaathi.lang') as Lang) || 'en-IN');
  const [editing, setEditing] = useState<Booking | null>(null);
  const [editErr, setEditErr] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => { save(bookings); }, [bookings]);
  useEffect(() => { localStorage.setItem('kaamsaathi.lang', lang); }, [lang]);
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t); } }, [toast]);

  const sorted = useMemo(() => [...bookings].sort(byTime), [bookings]);
  const today = toISO(new Date());
  const active = sorted.filter(b => !b.completed);
  const todays = active.filter(b => b.date === today);
  const upcoming = active.filter(b => b.date > today);
  const pending = bookings.filter(b => b.amount && !b.paid);
  const pendingTotal = pending.reduce((s, b) => s + (b.amount ?? 0), 0);
  const recent = [...bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);

  const update = (id: string, patch: Partial<Booking>) => setBookings(l => l.map(b => (b.id === id ? { ...b, ...patch } : b)));
  const remove = (id: string) => { if (confirm('Delete this booking?')) setBookings(l => l.filter(b => b.id !== id)); };
  const add = (d: Draft) => { setBookings(l => [...l, newBooking(d)]); setToast('Booking saved'); };

  const saveEdit = () => {
    if (!editing) return;
    const err = validate(editing);
    if (err) { setEditErr(err); return; }
    update(editing.id, editing); setEditing(null); setEditErr(''); setToast('Booking updated');
  };

  const actions = (b: Booking) => (<>
    {!b.completed && <button className="icon-btn" aria-label="Mark completed" onClick={() => update(b.id, { completed: true })}><CheckCircle2 size={20} /></button>}
    <button className="icon-btn" aria-label="Edit" onClick={() => { setEditing(b); setEditErr(''); }}><Pencil size={20} /></button>
    <button className="icon-btn danger" aria-label="Delete" onClick={() => remove(b.id)}><Trash2 size={20} /></button>
  </>);

  const list = (items: Booking[], empty: string) =>
    items.length ? <ul className="list">{items.map(b => <Row key={b.id} b={b}>{actions(b)}</Row>)}</ul> : <p className="empty">{empty}</p>;

  return (
    <div className="app">
      <header className="top">
        <div><h1>KaamSaathi</h1><p>Your business. Your voice.</p></div>
        <label className="lang">Language
          <select value={lang} onChange={e => setLang(e.target.value as Lang)}>
            <option value="en-IN">English</option><option value="hi-IN">हिन्दी</option><option value="kn-IN">ಕನ್ನಡ</option>
          </select>
        </label>
      </header>

      <main>
        {tab === 'home' && (<>
          <p className="welcome">Welcome back 👋 · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
          <VoiceBooking lang={lang} onSave={add} />
          <section className="card"><h2>Today’s appointments</h2>{list(todays, 'Nothing scheduled for today.')}</section>
          <section className="card"><h2>Upcoming bookings</h2>{list(upcoming, 'No upcoming bookings yet. Tap the microphone to add one.')}</section>
          <section className="card summary-pay"><h2>Pending payments</h2>
            <p className="big">₹{pendingTotal}</p><p className="meta">{pending.length} customer{pending.length === 1 ? '' : 's'} yet to pay</p>
            <button className="link" onClick={() => setTab('payments')}>See who owes you →</button></section>
          <section className="card"><h2>Recent activity</h2>
            {recent.length ? <ul className="plain">{recent.map(b => <li key={b.id}>Booking: {b.service} for {b.customer}, {formatDateLabel(b.date)}</li>)}</ul> : <p className="empty">No activity yet.</p>}</section>
          <section className="card tools"><h2>Sample data</h2>
            <button className="btn btn-ghost" onClick={() => { setBookings(reset()); setToast('Sample data restored'); }}><RotateCcw size={16} /> Reset to sample data</button>
            <button className="btn btn-ghost" onClick={() => { if (confirm('Remove all bookings?')) setBookings(clearAll()); }}>Clear everything</button></section>
        </>)}

        {tab === 'jobs' && (<section className="card"><h2>All bookings</h2>{list(sorted, 'No bookings saved. Go to Home and tap the microphone.')}</section>)}

        {tab === 'payments' && (<>
          <section className="card"><h2>Pending</h2>
            {pending.length ? <ul className="list">{pending.map(b => (
              <Row key={b.id} b={b}><button className="btn btn-ok small" onClick={() => { update(b.id, { paid: true }); setToast(`${b.customer}: payment received`); }}>Mark received</button></Row>))}</ul>
              : <p className="empty">All payments are cleared 🎉</p>}</section>
          <section className="card"><h2>Received</h2>
            {bookings.filter(b => b.amount && b.paid).length
              ? <ul className="list">{bookings.filter(b => b.amount && b.paid).map(b => <Row key={b.id} b={b}><button className="btn btn-ghost small" onClick={() => update(b.id, { paid: false })}>Undo</button></Row>)}</ul>
              : <p className="empty">No payments received yet.</p>}</section>
        </>)}
      </main>

      {editing && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="Edit booking">
          <div className="card">
            <h2>Edit booking</h2>
            <BookingForm value={editing} onChange={v => setEditing({ ...editing, ...v } as Booking)} />
            {editErr && <p role="alert" className="error">{editErr}</p>}
            <div className="actions"><button className="btn btn-ok" onClick={saveEdit}>Save changes</button>
              <button className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button></div>
          </div>
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}

      <nav className="tabs">
        {([['home', Home, 'Home'], ['jobs', CalendarCheck, 'Bookings'], ['payments', IndianRupee, 'Payments']] as const).map(([k, Icon, label]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><Icon size={22} />{label}</button>))}
      </nav>
    </div>
  );
}
