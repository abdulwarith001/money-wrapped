# moneywrapped.

A Spotify Wrapped-style financial year-in-review web app. Upload a bank statement (PDF, CSV, or Excel) and experience an animated, sound-backed 10-slide story, a downloadable PNG share card, and a full transaction breakdown.

**100% on-device:** All parsing and analytics run locally in your browser. Your statement never leaves your device.

## Highlights

- **Verified PDF Parsers**: Calibrated for **OPay**, **Kuda Bank**, and **UBA** (including password-protected PDFs), plus bank detection and universal **CSV / Excel** support with an interactive column mapper.
- **10-Slide Interactive Story**: 9:16 story player with interactive quizzes, top recipients, 12-month spending rhythm, category breakdown, small-spend leaks, peak alerts, Money Age reveal, and an interactive press-and-hold persona finale.
- **Soundtrack & Tactile Audio**: Bundled studio MP3 tracks (`Tech House`, `Hip Hop`, `Upbeat`) with 1-tap cycling and Web Audio API sound effects.
- **Shareable PNG Poster**: 4 curated poster themes with a privacy toggle to hide exact amounts before saving.

## Getting Started

```bash
npm install
npm run dev
```

## Scripts

- `npm run dev` — Start the Vite development server
- `npm run build` — Type-check and build for production
- `npm test` — Run parser and analytics unit tests with Vitest
- `npm run preview` — Preview the production build locally
