import type { Draft } from '../types';
import { formatDateLabel, formatTime } from '../lib/parser';

export const SERVICE_OPTIONS = ['AC Repair', 'Plumbing', 'Electrical', 'Appliance Repair', 'Other'];

interface Props {
  value: Partial<Draft>;
  onChange: (v: Partial<Draft>) => void;
  readOnly?: boolean;
  missing?: string[];
}

export default function BookingForm({ value, onChange, readOnly, missing = [] }: Props) {
  const set = (k: keyof Draft, v: string | number | undefined) => onChange({ ...value, [k]: v });
  const cls = (k: string) => 'field' + (missing.includes(k) ? ' field-missing' : '');

  if (readOnly) {
    const rows: [string, string][] = [
      ['Customer', value.customer ?? '—'],
      ['Service', value.service ?? '—'],
      ['Date', value.date ? `${formatDateLabel(value.date)} (${value.date})` : '—'],
      ['Time', value.time ? formatTime(value.time) : '—'],
      ['Location', value.address || 'Not mentioned'],
      ['Payment due', value.amount ? `₹${value.amount}` : 'Not mentioned'],
    ];
    return <dl className="summary">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
  }

  return (
    <div className="form">
      <label className={cls('customer')}>Customer name
        <input value={value.customer ?? ''} onChange={e => set('customer', e.target.value)} placeholder="e.g. Ramesh" />
      </label>
      <label className={cls('service')}>Type of work
        <select value={value.service ?? ''} onChange={e => set('service', e.target.value || undefined)}>
          <option value="">Choose…</option>
          {SERVICE_OPTIONS.map(s => <option key={s}>{s}</option>)}
          {value.service && !SERVICE_OPTIONS.includes(value.service) && <option>{value.service}</option>}
        </select>
      </label>
      <div className="row">
        <label className={cls('date')}>Date
          <input type="date" value={value.date ?? ''} onChange={e => set('date', e.target.value || undefined)} />
        </label>
        <label className={cls('time')}>Time
          <input type="time" value={value.time ?? ''} onChange={e => set('time', e.target.value || undefined)} />
        </label>
      </div>
      <label className="field">Location (optional)
        <input value={value.address ?? ''} onChange={e => set('address', e.target.value || undefined)} placeholder="e.g. Yeshwanthpur" />
      </label>
      <label className="field">Payment due ₹ (optional)
        <input type="number" min={0} inputMode="numeric" value={value.amount ?? ''}
          onChange={e => set('amount', e.target.value === '' ? undefined : Number(e.target.value))} />
      </label>
    </div>
  );
}
