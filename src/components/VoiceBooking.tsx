import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Check, X, Pencil, Keyboard, Loader2 } from 'lucide-react';
import type { Draft, Lang } from '../types';
import { parseBooking, parseYesNo, formatDateLabel, formatTime } from '../lib/parser';
import { validate } from '../lib/store';
import { listen, speak, recognitionSupported } from '../lib/speech';
import BookingForm from './BookingForm';

type Phase = 'idle' | 'listening' | 'review';
const LABEL: Record<string, string> = { customer: 'customer name', service: 'type of work', date: 'date', time: 'time' };

function readback(d: Partial<Draft>, lang: Lang): string {
  const when = `${formatDateLabel(d.date!)} ${formatTime(d.time!)}`;
  const pay = d.amount ? ` ₹${d.amount}` : '';
  if (lang === 'hi-IN') return `मैंने समझा: ${d.customer} के यहाँ ${d.service}, ${when}।${pay ? ' बकाया' + pay + '।' : ''} क्या मैं सेव करूँ?`;
  if (lang === 'kn-IN') return `${d.customer} ಅವರ ಮನೆಯಲ್ಲಿ ${d.service}, ${when}.${pay ? ' ಬಾಕಿ' + pay + '.' : ''} ಉಳಿಸಲೇ?`;
  return `I understood that you have a ${d.service} appointment with ${d.customer}, ${when}.${pay ? ` ${pay} is due.` : ''} Should I save it?`;
}

interface Props { lang: Lang; onSave: (d: Draft) => void }

export default function VoiceBooking({ lang, onSave }: Props) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [answering, setAnswering] = useState(false);
  const [heard, setHeard] = useState('');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const [typed, setTyped] = useState('');
  const [draft, setDraft] = useState<Partial<Draft>>({});
  const [assumptions, setAssumptions] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [formError, setFormError] = useState('');
  const stopRef = useRef<(() => void) | null>(null);
  const supported = recognitionSupported();
  const missing = (['customer', 'service', 'date', 'time'] as const).filter(k => !draft[k]);

  useEffect(() => () => { stopRef.current?.(); window.speechSynthesis?.cancel(); }, []);

  const reset = () => {
    stopRef.current?.(); window.speechSynthesis?.cancel();
    setPhase('idle'); setAnswering(false); setHeard(''); setInterim(''); setError(''); setTyped('');
    setDraft({}); setAssumptions([]); setEditing(false); setFormError('');
  };

  const understand = (text: string) => {
    setHeard(text);
    const r = parseBooking(text);
    setDraft(r.draft); setAssumptions(r.assumptions); setPhase('review'); setFormError('');
    if (r.missing.length) {
      setEditing(true);
      speak(`I still need the ${r.missing.map(m => LABEL[m]).join(' and ')}. Please say it again or fill it in.`, 'en-IN');
    } else { setEditing(false); speak(readback(r.draft, lang), lang); }
  };

  const confirm = () => {
    const err = validate(draft);
    if (err) { setFormError(err); setEditing(true); return; }
    onSave(draft as Draft);
    speak(`Saved. ${draft.service} with ${draft.customer}, ${formatDateLabel(draft.date!)} at ${formatTime(draft.time!)}.`, 'en-IN');
    reset();
  };

  const start = (forAnswer = false) => {
    setError(''); setInterim(''); setAnswering(forAnswer); setPhase(p => (forAnswer ? p : 'listening'));
    window.speechSynthesis?.cancel();
    const stop = listen(lang, {
      onInterim: setInterim,
      onFinal: (text, conf) => {
        setInterim('');
        if (forAnswer) {
          const a = parseYesNo(text);
          if (a === 'yes') confirm();
          else if (a === 'no') reset();
          else { setError(`I heard "${text}". Please say yes or no, or use the buttons.`); }
        } else if (!text) setError("I didn't catch that. Please try again.");
        else {
          if (conf && conf < 0.6) setError('I am not very sure I heard that correctly — please check the details below.');
          understand(text);
        }
      },
      onError: m => { setError(m); if (!forAnswer) setPhase(p => (p === 'listening' ? 'idle' : p)); },
      onEnd: () => { setInterim(''); setAnswering(false); setPhase(p => (p === 'listening' ? 'idle' : p)); },
    });
    if (!stop) { if (!supported) setError('Voice input is not supported in this browser. Use Chrome or Edge, or type the booking below.'); setPhase(p => (p === 'listening' ? 'idle' : p)); }
    stopRef.current = stop;
  };

  const listening = phase === 'listening' || answering;

  return (
    <section className="card voice" aria-label="Voice assistant">
      {phase !== 'review' && (
        <>
          <button className={'mic' + (listening ? ' mic-on' : '')} onClick={() => (listening ? stopRef.current?.() : start())}
            aria-label={listening ? 'Stop listening' : 'Talk to KaamSaathi'}>
            {listening ? <Loader2 size={44} className="spin" /> : supported ? <Mic size={44} /> : <MicOff size={44} />}
          </button>
          <p className="mic-label">{listening ? 'Listening… speak now' : 'Talk to KaamSaathi'}</p>
          <p className="hint">Try: “Tomorrow at 10 AM, AC repair at Ramesh’s house.”</p>
          {!supported && <p className="note">Voice input isn’t supported in this browser. Typing below works the same way.</p>}
          {interim && <p className="heard">“{interim}…”</p>}
        </>
      )}
      {error && <p role="alert" className="error">{error}</p>}

      {phase === 'idle' && (
        <div className="manual">
          <label><Keyboard size={16} /> Or type the booking
            <textarea rows={2} value={typed} onChange={e => setTyped(e.target.value)} placeholder="Tomorrow at 10 AM, AC repair at Ramesh's house" />
          </label>
          <button className="btn" disabled={!typed.trim()} onClick={() => understand(typed.trim())}>Understand this</button>
        </div>
      )}

      {phase === 'review' && (
        <div className="review">
          <h3>{missing.length ? 'I need a little more' : 'Please confirm this booking'}</h3>
          {heard && <p className="heard">You said: “{heard}”</p>}
          {assumptions.map(a => <p key={a} className="note">⚠ {a}. Please check.</p>)}
          {missing.length > 0 && <p className="error">Missing: {missing.map(m => LABEL[m]).join(', ')}</p>}
          <BookingForm value={draft} onChange={setDraft} readOnly={!editing} missing={missing} />
          {formError && <p role="alert" className="error">{formError}</p>}
          <div className="actions">
            <button className="btn btn-ok" onClick={confirm}><Check size={20} /> Confirm booking</button>
            <button className="btn" onClick={() => setEditing(e => !e)}><Pencil size={18} /> {editing ? 'Done editing' : 'Edit details'}</button>
            <button className="btn btn-ghost" onClick={reset}><X size={18} /> Cancel</button>
          </div>
          {supported && <button className="link" onClick={() => start(true)} disabled={answering}><Mic size={16} /> {answering ? 'Listening for yes / no…' : 'Answer by voice (say yes or no)'}</button>}
        </div>
      )}
    </section>
  );
}
