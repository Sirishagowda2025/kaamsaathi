import type { Lang } from '../types';

/* Minimal typings: the Web Speech API is not in lib.dom for all TS versions. */
interface SRResult { 0: { transcript: string; confidence: number }; isFinal: boolean }
interface SREvent { resultIndex: number; results: ArrayLike<SRResult> }
interface SR {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  onresult: ((e: SREvent) => void) | null; onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null; onstart: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type SRCtor = new () => SR;

const Ctor = (): SRCtor | undefined => {
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export const recognitionSupported = () => typeof window !== 'undefined' && !!Ctor();
export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone permission was blocked. Allow the microphone in your browser, or type the booking below.',
  'service-not-allowed': 'This browser blocked speech recognition. Type the booking below instead.',
  'no-speech': "I didn't hear anything. Tap the microphone and try again, or type the booking.",
  'audio-capture': 'No microphone was found. Connect one, or type the booking.',
  network: 'Speech recognition needs an internet connection in this browser. You can type the booking instead.',
  'language-not-supported': 'This language is not supported by your browser’s speech engine. Try English or type the booking.',
  aborted: 'Listening was stopped.',
};

export interface Listener {
  onInterim: (t: string) => void;
  onFinal: (t: string, confidence: number) => void;
  onError: (msg: string) => void;
  onEnd: () => void;
}

/** Starts one recognition session. Returns a stop function, or null if unsupported. Real audio only — no simulation. */
export function listen(lang: Lang, l: Listener): (() => void) | null {
  const C = Ctor();
  if (!C) return null;
  const r = new C();
  r.lang = lang; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  let gotFinal = false;
  r.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      if (res.isFinal) { gotFinal = true; l.onFinal(res[0].transcript.trim(), res[0].confidence); }
      else interim += res[0].transcript;
    }
    if (interim) l.onInterim(interim);
  };
  r.onerror = e => { if (e.error !== 'aborted') l.onError(ERRORS[e.error] ?? `Speech recognition error: ${e.error}`); };
  r.onend = () => { if (!gotFinal) { /* error handler already reported if any */ } l.onEnd(); };
  try { r.start(); } catch { l.onError('Could not start the microphone. Please try again.'); return null; }
  return () => { try { r.stop(); } catch { /* already stopped */ } };
}

export function speak(text: string, lang: Lang, onDone?: () => void): void {
  if (!ttsSupported()) { onDone?.(); return; }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang; u.rate = 0.95;
  const voice = window.speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === lang);
  if (voice) u.voice = voice;
  u.onend = () => onDone?.(); u.onerror = () => onDone?.();
  window.speechSynthesis.speak(u);
}
