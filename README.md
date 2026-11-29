# KaamSaathi — Your business. Your voice.

A voice-first booking assistant for independent electricians, plumbers, AC technicians and home-repair workers.
Built for **Wispr Flow — Build for Bharat, Round 2** (theme: Livelihoods and small business, Karnataka).

## Problem statement
Independent service workers run their business from memory, phone calls and WhatsApp. Bookings get missed, follow-ups are forgotten and payments are delayed. Typing into business software is slow in the field and hard for people who prefer speaking Kannada or Hindi.

## Target users
Independent electricians, plumbers, AC and appliance technicians and other local service providers, with limited experience of business software.

## Core features
- **Speak → Understand → Confirm → Save → Display** booking flow (the main feature)
- Large microphone button, live transcript, English / Hindi / Kannada (`en-IN`, `hi-IN`, `kn-IN`) recognition language
- On-device booking parser: customer, service, date (today / tomorrow / day after tomorrow / explicit dates), time (10 AM, 5:30 PM, "10 in the morning", "10 baje"), optional ₹ amount and location
- Spoken read-back (SpeechSynthesis) and yes/no by voice or buttons
- Nothing is saved without confirmation; missing fields are highlighted and block saving
- Typed fallback that uses the exact same flow
- Dashboard, bookings (complete / edit / delete), payments (mark received), reset sample data
- Data persists in LocalStorage

## Technology stack
React 18 + TypeScript, Vite, plain CSS, lucide-react, Web Speech API (recognition + synthesis), LocalStorage, Docker + Nginx. No API keys, no paid services, no environment variables.

## Run locally
```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 23 unit/UI tests
npm run build
```

## Run with Docker
```bash
docker compose up --build
# open http://localhost:3000
```
The app starts with no `.env` file. Port `3000` on the host maps to Nginx on port 80 in the container.

## Voice-browser compatibility
- Best: **Chrome / Edge** (desktop and Android). The microphone works on `http://localhost` and on HTTPS.
- Chrome's speech recognition sends audio to the browser vendor's service, so it **needs internet**.
- Firefox and some other browsers have no SpeechRecognition: the app says so and the typed input works.
- Hindi/Kannada recognition quality depends on the browser engine, accent and noise. Spoken replies need an installed voice for the language.

## Limitations (honest list)
- The parser is rule-based. It handles common phrasings, not every sentence. Native-script Hindi/Kannada booking sentences are not parsed (romanised text and the engine's English/Latin output are). "kal" is assumed to mean tomorrow and is flagged.
- If no AM/PM is spoken, hours 1–6 are assumed PM and 7–11 AM, and the user is warned.
- Recognition accuracy has **not** been measured with real workers.
- Voice queries ("what jobs do I have tomorrow?"), reminders and voice payment commands from Round 1 are not in this prototype.
- Data lives only in the browser on one device (no sync, no backup).
- Docker setup was written to the competition's requirements; run the command above to verify on your machine.

## Future improvements
Voice queries and reminders, voice payment commands, better Kannada/Hindi parsing, a swappable speech engine, cloud backup and WhatsApp reminders.

## Project layout
`src/` app code · `tests/` Vitest tests · `Dockerfile`, `nginx.conf`, `docker-compose.yml`
