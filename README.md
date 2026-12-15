# NIBO — AI 3D Companion

**"Your Little World. Your Best Companion."**
**"عالمك الصغير، ورفيقك الأقرب."**

## Architecture Overview
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4 (explicit Light/Dark mode + RTL/LTR), Framer Motion, Lucide Icons.
- **3D Companion Engine**: Real Three.js WebGL scene (`src/components/NiboViewport3D.tsx`) with a 12+ part sculpted pearl-white NIBO robot, procedural OLED visor canvas supporting 11 expressions (`happy`, `laughing`, `curious`, `surprised`, `thinking`, `sleeping`, `dancing`, `sad`, `excited`, `listening`, `speaking`), blinking, look tracking, lip-sync equalizer bars, live cosmetics, 5 customizable rooms, furniture props, `OrbitControls`, part-tap raycasting, and a GLB/GLTF adapter (`src/three/niboModelLoader.ts`) for future asset swaps.
- **Backend (`server.ts`)**: Express server mounting Vite middleware in dev and serving `dist/` in production. Handles:
  - `GET /api/health` — Liveness probe.
  - `GET /api/status` — Reports whether `GEMINI_API_KEY`, TTS, and payment keys are configured (never leaks secrets).
  - `POST /api/chat` — Gemini Interactions API (`@google/genai`, `store: false`) with Zod validation, sliding-window rate limiting, NIBO personality system, multilingual support (`en`, `ar`, `aeb`, `fr`), optional approved memories, and structured JSON output returning `{ reply, emotion, suggestedMemory? }`.
  - `POST /api/tts` — Optional server-side Gemini Flash Lite TTS (`gemini-3.8-flash-lite-tts`, `v1beta`) returning WAV audio base64 with automatic fallback to browser `speechSynthesis`.
  - `POST /api/word-clue` — Optional live Gemini riddle clue generator for Guess the Word.
  - `GET /api/admin/stats` — Protected by Firebase ID token JWT verification (`jose`) and verified administrator email check.
- **Database & Auth**: Firebase Firestore + Google Authentication (`firebase-applet-config.json`), hardened `firestore.rules` (Eight Pillars), strict `firebase-blueprint.json`, and local `Guest Mode` persistence fallback.
- **Games Center**: Five playable mini-games — Rock Paper Scissors, Memory Challenge, Guess the Word, Reaction Challenge, and Rhythm & Dance.
- **Android Module**: Native Kotlin `FloatingNiboService.kt`, `MainActivity.kt`, `AndroidManifest.xml`, and build instructions in `/android/README_ANDROID.md`.

## Environment Variables
See `.env.example` for all required and optional variables (`GEMINI_API_KEY`, `GEMINI_DEFAULT_MODEL`, `AI_RATE_LIMIT_PER_MIN`, `PAYMENT_PROVIDER_KEY`). Never place API keys in frontend source code.

## Running Locally
```bash
npm install
npm run dev
```
Production build:
```bash
npm run build
npm start
```

## Privacy & Terms Summary
- NIBO never activates the microphone silently or records users in the background.
- Personal memories are strictly optional and ask explicit permission before saving.
- Users can view, edit, delete individual memories, delete all memories, or delete their profile data anytime from **Profile**.
- Subscription checkout is intentionally disabled until a real payment provider (`PAYMENT_PROVIDER_KEY`) is configured on the server.
- Camera features are disabled by default.
