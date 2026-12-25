# GreenMind: mental health journal

React + Vite + Tailwind frontend, Express + SQLite (built-in `node:sqlite`) backend.

## Requirements

Node.js **22.13 or newer** (uses the built-in `node:sqlite`, so nothing needs compiling: no Python or Visual Studio tools).

## Quick start

```bash
npm install          # installs frontend AND server (postinstall)
npm run seed         # optional demo data: client demo@greenmind.app / demo1234,
                     #   therapists lejla@greenmind.app and amar@greenmind.app / therapist123
npm run dev          # API on :4000 + web on :5173 (Vite proxies /api to the API)
```

Open http://localhost:5173.

Production on one port: `npm run build && npm start` (the API serves `dist/`), then open http://localhost:4000.

Tests: `npm test` runs 14 frontend tests (Vitest + Testing Library) and 13 API tests.

Configuration: copy `server/.env.example` to `server/.env`. **Set `JWT_SECRET` and `DATA_KEY` before deploying, and back up `DATA_KEY`.**
`OPENAI_API_KEY` is optional; without it, "Reflect" uses the built-in local analysis.

## Privacy & security

- **Encrypted journal:** entry titles and text, check-in notes and session notes are stored with AES-256-GCM. The database file alone can't be read. Existing plain-text data is encrypted automatically on first start.
- **Cookie sessions:** login uses an `httpOnly` cookie, so page scripts can't read the session.
- **Login limits** are stored in the database and survive restarts (8 failed tries per account / 15 min).
- **Therapists** see only the client's name, the time and the note sent with a request. They never see journal entries or moods.
- Entries flagged for crisis language are never sent to the AI.

## Languages

The whole app is available in Bosnian and English (switch: BS / EN). The choice is saved on the account, the analyzer understands both languages, and AI reflections are written in the chosen language.

## Features

| Area | What it does |
|---|---|
| Accounts | Register / sign in (bcrypt + JWT), edit profile, change password, export all data as JSON, delete account (cascades) |
| Journal | Create / edit / delete entries, title, date, mood, tags, favorites, full-text search, filters by tone and tag, pagination, auto-saved drafts |
| Prompts | 24 prompts in 6 categories; prompt of the day chosen from your recent mood and emotions |
| Reflection | With `OPENAI_API_KEY`: AI reads the whole entry and returns tone, emotions and an insight. Otherwise (or if the AI fails): local analyzer for English and Bosnian with phrases, negation, intensifiers and “but” weighting |
| Safety | Entries that mention self-harm or suicide show a support banner with crisis lines; dedicated `/help` page, linked from every screen |
| Check-ins | Mood, emotions, energy, sleep and a note; 14-day history |
| Dashboard | Streaks, average mood, mood + sleep chart (14/30/90 days), weekly goal ring, top feelings, 16-week activity heatmap, mood by weekday, plain-language insights (trend, sleep effect, best weekday, toolbox effect) |
| Habits | Weekly habits with targets and daily check-off |
| Toolbox | Box / 4-7-8 / even breathing (animated), 5-4-3-2-1 grounding, body scan, self-compassion pause, gratitude list (saves to journal); logs duration and mood before/after |
| Therapists | Therapist accounts with their own listing and a requests inbox (confirm / decline / complete, with a message to the client). Clients search, book free slots and see replies. Sample listings are marked and can't be booked |

## Project layout

```
server/
  src/index.js          Express app, routes, error handling, serves dist/
  src/db.js             SQLite schema (9 tables) + seeding
  src/analysis.js       Local text analysis + crisis detection (+ optional OpenAI)
  src/routes/           auth, entries, wellness (moods, prompts, toolbox, goals), therapists, stats, account
  src/seed-data.js      Prompts and SAMPLE therapist listings (replace with real, verified providers)
  src/seed-demo.js      Demo account generator
  test/api.test.js
src/
  lib/api.js            fetch wrapper with token
  context/              Auth and toast providers
  components/app/       App layout (sidebar + mobile nav) and shared UI
  pages/                Dashboard, Journal, CheckIn, Toolbox, Therapists, Profile, Auth, Crisis
  components/           Landing page sections
```

## API overview

All under `/api`. Protected routes need `Authorization: Bearer <token>`.

- `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
- `GET|POST /entries`, `GET|PATCH|DELETE /entries/:id`, `GET /entries/tags`, `POST /entries/analyze`
- `GET|POST /moods`, `DELETE /moods/:id`
- `GET /prompts`, `GET /prompts/daily`
- `GET /stats?today=YYYY-MM-DD&days=30`
- `GET|POST /goals`, `PATCH|DELETE /goals/:id`, `POST /goals/:id/toggle`
- `GET|POST /toolbox/sessions`
- `GET /therapists`, `GET /therapists/:id`, `GET /therapists/:id/availability?date=`
- `GET|POST /appointments`, `PATCH /appointments/:id/cancel`
- `PATCH /account`, `POST /account/password`, `GET /account/export`, `DELETE /account`
- `POST /analyze-demo` (public, nothing stored)

## Deploying

The frontend can go on Netlify (`npm run build`, publish `dist`, set `VITE_API_URL` to your API URL + `/api`).
The API needs a host with a persistent disk for the SQLite file (Render, Railway, Fly.io, a VPS); serverless functions won't keep the database.
Set `JWT_SECRET` and `DATA_KEY` there.

Easiest setup for Netlify + a separate API: let Netlify proxy the API so the session cookie stays on your own domain. In `public/_redirects`, put this line **above** the existing one:

```
/api/*  https://YOUR-API-HOST/api/:splat  200
```

Then leave `VITE_API_URL` unset. (If you call the API on another domain directly instead, set `CORS_ORIGIN` to your site and `COOKIE_SAMESITE=none`.)

## Notes

- Crisis phone numbers in `src/pages/Crisis.jsx` were checked for Bosnia and Herzegovina, the EU, US and UK; verify them for any other region you add.
- GreenMind is a self-care tool, not a medical device. The analysis is keyword-based and is not a diagnosis.
